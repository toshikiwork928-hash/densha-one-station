"""Compare saved station QA runs without launching another scene or driving a train.

The before and after games must use the same Chromium, locale, test clock and GPU.
See docs/station-architecture/ground-1a/README.md for the input directory layout.
"""
import argparse
import gzip
import hashlib
import json
import re
from pathlib import Path
import subprocess

STATIONS = {'ta':'忠岡', 'io':'和泉大宮', 'ky':'孝子'}
CONTROLS = {'s-west','t-front','s-approach','t-approach','h-approach','n-approach','n-city','h-suwa'}
FIELDS = ('viewMatrix','projection','station','eye','aim','fov','pixels','time','weather',
          'route','trackY','mid','lat','up','renderer')
DISPLAY = {'triangles','calls','parts','visible'}
ASSETS = Path(__file__).resolve().parents[3] / 'src/world/field'

def read(path):
    return json.loads(path.read_text())

def lines(path):
    return [json.loads(s) for s in path.read_text().splitlines() if s.startswith('{')]

def sha(data):
    return hashlib.sha256(data).hexdigest()

def controls(root, before, after, draft=None, fallback=False):
    base,new=(read(root/d/'views.json') for d in (before,after))
    draft=draft or {}
    assert base.keys() <= new.keys() and draft.keys() <= base.keys()
    if fallback:
        assert base.keys()==new.keys() and set(STATIONS)=={k[:2] for k in base}
        assert all(v['failure'] and not v['pieces'] and not v['glb'] for v in new.values())
    else:
        assert CONTROLS <= base.keys()
    for key, source in base.items():
        assert source['frame']==new[key]['frame'], (key,'frame')
        if 'sky' in source:assert source['sky']==new[key]['sky']
        for other in (new[key],draft.get(key,source)):
            for field in FIELDS:
                assert source[field]==other[field], (key,field)
    # The retained first draft used the same physical cameras, but captured
    # two sets of gates first. Keep those differences visible to reviewers.
    history={k:[base[k]['frame'],v['frame']] for k,v in draft.items() if v['frame']!=base[k]['frame']}
    same = {}
    for key in sorted(base if fallback else CONTROLS):
        a,b = [root/d/(key+'.webp') for d in (before,after)]
        same[key] = {'byteIdentical':a.read_bytes()==b.read_bytes()}
        if not same[key]['byteIdentical']:
            for metric in ['AE','RMSE']:
                proc=subprocess.run(['magick','compare','-metric',metric,str(a),str(b),'null:'],
                                    capture_output=True,text=True)
                assert proc.returncode in (0,1), proc.stderr
                same[key][metric]=proc.stderr.strip()
        same[key]['deltaDraws']=new[key]['calls']-base[key]['calls']
        same[key]['deltaTriangles']=new[key]['triangles']-base[key]['triangles']
        if 'census' in base[key]:
            groups=[view[key]['census'] for view in (base,new)]
            assert all(groups)
            delta={}
            for label in sorted(groups[0].keys()|groups[1].keys()):
                old,current=[row.get(label,[0,0]) for row in groups]
                if old!=current:
                    delta[label]=[b-a for a,b in zip(old,current,strict=True)]
            same[key]['drawGroups']=delta
            same[key]['unattributed']=[
                same[key][field]-sum(pair[i] for pair in delta.values())
                for i,field in enumerate(['deltaDraws','deltaTriangles'])]
    return {'fixed':len(base),'withDraft':len(draft),'draftSequenceDifferences':history,
            'candidate':len(new),'controls':same}

def rain_alignment(files,count):
    """Find any exact overlap of the two unmodified point buffers in creation order."""
    def ordered(path):
        raw=read(path)
        assert len(raw)==count*8
        out=[]
        for i in range(count):
            j,k=6*i,6*count+2*i
            assert raw[j:j+3]==raw[j+3:j+6] and raw[k]==raw[k+1]
            out.extend(raw[j:j+3])
            out.append(raw[k])
        return out
    a,b=map(ordered,files)
    # Each segment consumes x, y, z and aRnd. Count scalars, even if the
    # two buffers do not line up on a whole raindrop. A match has to extend
    # to the end of one buffer. Short coincidental matches are ignored.
    size=len(a)
    for left,right,sign in [(a,b,1),(b,a,-1)]:
        for i in range(size-15):
            if left[i]==right[0] and left[i:]==right[:size-i]:
                return dict(values=size,candidateOffset=i*sign,overlap=size-i)
    return dict(values=size,candidateOffset=None,overlap=0)

def matched_rain(root):
    """Keep the natural pair and report a second pair at identical rain positions."""
    old,new='base-fixed-night','fixed-night'
    report=controls(root,old,new)
    assert report['fixed']==report['candidate']==len(CONTROLS)
    shots,original,locked=(read(root/d/'views.json') for d in ('base-night',old,new))
    arrays=[root/'run/particles.json',root/new/'original.json']
    expected,initial=[sha(f.read_bytes()) for f in arrays]
    same=report['controls']
    for key in sorted(CONTROLS):
        a,b=original[key],locked[key]
        for col in (*FIELDS,'frame','sky'):
            assert a[col]==shots[key][col]
        assert a['particles']==b['particles'] and a['particles']['vertices']>0
        assert b['rainInputs']['original']==initial
        assert a['rainInputs']['original']==a['rainInputs']['applied']==b['rainInputs']['applied']==expected
        # Do not assume bit-identical rendering. Report any image differences.
        pair=[(root/d/(key+'.png')).read_bytes() for d in (old,new)]
        assert all(p.startswith(b'\x89PNG') for p in pair)
        same[key]['losslessIdentical']=pair[0]==pair[1]
        same[key]['repeatedBase']=(root/old/(key+'.webp')).read_bytes()==(root/'base-night'/(key+'.webp')).read_bytes()
    one=sorted(CONTROLS)[0]
    alignment=rain_alignment(arrays,original[one]['particles']['count'])
    trace=root/'run/rain-trace.json'
    if trace.exists():
        values=read(trace)
        a,b=values['base'],values['candidate']
        assert (a['sha256'],b['sha256'])==(expected,initial)
        prior=0
        differences={}
        for (left,n),(right,m) in zip(a['marks'],b['marks'],strict=True):
            assert left==right and left not in differences
            differences[left]=m-n-prior
            prior=m-n
        assert differences==values['stageDifference'] and a['marks'][-1][0]=='rain'
        assert prior==values['total']==alignment['candidateOffset']
        alignment.update(baseCalls=a['marks'][-1][1],candidateCalls=b['marks'][-1][1],
                         stageDifference=differences)
    return {**report,'particles':original[one]['particles'],'original':original[one]['rainInputs'],
            'candidate':locked[one]['rainInputs'],
            'alignment':alignment}

def frames(root):
    draft = read(root/'draft/views.json') if (root/'draft/views.json').exists() else {}
    checks={'mid':controls(root,'base','final',draft)}
    # Historical intermediate captures are evidence of specific adjustments.
    # Keep them apart from live-response hash checks against the current GLBs.
    for folder,live in (('revision','final'),('relamp','final'),('west','final'),('platform-early','platform'),('shutter','platform'),('taxi-early','taxi'),('taxi-reverse','taxi'),('landing-before','final')):
        if not (root/folder/'views.json').exists():continue
        history=read(root/folder/'views.json')
        current=read(root/live/'views.json')
        extra={}
        for key,old in history.items():
            for field in (*FIELDS,'frame'):
                assert old[field]==current[key][field], (key,field)
            if 'modelMatrix' in old:assert old['modelMatrix']==current[key]['modelMatrix']
            a,b=[root/version/(key+'.webp') for version in (folder,live)]
            extra[key]=dict(before=sha(a.read_bytes()),after=sha(b.read_bytes()))
            # The cumulus atlas is built in slices of CPU time. Keep its
            # progress visible in the historical architectural comparisons.
            assert old['sky']['time']==current[key]['sky']['time']
            if old['sky']!=current[key]['sky']:
                extra[key]['cumulus']=[s['sky']['cumulus'] for s in (old,current[key])]
        checks[folder]=extra
    if (root/'base-low/views.json').exists(): checks['low']=controls(root,'base-low','low')
    if (root/'base-night/views.json').exists(): checks['night']=controls(root,'base-night','night')
    if (root/'fixed-night/views.json').exists():checks['sameRain']=matched_rain(root)
    for key in ('fallback','fallback-up'):
        if (root/('base-'+key)/'views.json').exists():
            checks[key]=controls(root,'base-'+key,key,fallback=True)
    if (root/'anchors/views.json').exists() and (root/'base-anchors/views.json').exists():
        base,final=(read(root/d/'views.json') for d in ('base-anchors','anchors'))
        assert base.keys()==final.keys()=={k+'-anchors' for k in STATIONS}
        for key in base:
            for field in (*FIELDS,'frame','sky'):
                assert base[key][field]==final[key][field],(key,field)
        checks['photoCameras']=sorted(base)
    sources = {}
    suites = {}
    for folder in sorted(root.glob('*/views.json')):
        if folder.parent.name in ('base','draft','revision','relamp','west','platform-early','shutter','taxi-early','taxi-reverse','landing-before') or folder.parent.name.startswith('stage'):continue
        views=read(folder)
        suites[folder.parent.name]=len(views)
        for key,rec in views.items():
            assert (folder.parent/(key+'.webp')).stat().st_size>4500
            for name, digest in rec.get('glb',{}).items():
                if name not in sources:
                    asset=(ASSETS/name).read_bytes()
                    sources[name]={'source':sha(asset),'glb':sha(gzip.decompress(asset))}
                assert all(digest[k]==v for k,v in sources[name].items()), (name,folder)
                if key[:2] in STATIONS:
                    assert any(n.startswith('Shell_') for n in rec['pieces'])
                    if '-lite' in name:assert not any(n.startswith('Detail_') for n in rec['pieces'])
    return {**checks,'assets':sources,'suites':suites}

def performance(root):
    comparison=[]
    for suffix in ('','-low'):
        pair=[root/(stem+suffix)/'views.json' for stem in ('perf-base','perf')]
        before,after=map(read,pair)
        assert before.keys()==after.keys()=={key+'-approach' for key in STATIONS}
        # Time the two northern stations at the same point after a fresh
        # load, so the second measurement never inherits a previous warmup.
        assert before['io-approach']['frame']==before['ta-approach']['frame']
        for key,a in before.items():
            b=after[key]
            for field in (*FIELDS,'frame','sky'):
                assert a[field]==b[field], (key,field)
            name=('station-kyoshi' if key.startswith('ky-') else 'station-senshu')
            name+=('-lite' if suffix else '')+'.glb.gz'
            assert not a['glb'] and set(b['glb'])=={name}
            assert b['glb'][name]['source']==sha((ASSETS/name).read_bytes())
            assert any(piece.startswith('Shell_') for piece in b['pieces'])
            assert not suffix or not any(piece.startswith('Detail_') for piece in b['pieces'])
            for record in (a,b):
                frames=sorted(record['frameMs'])
                assert len(frames)==20 and frames[0]>0
                assert record['p95']==frames[18] and record['median']==sum(frames[9:11])/2
            fields=['calls','triangles','median','p95']
            comparison.append(dict(station=a['station'],pixels=a['pixels'],
                quality='low' if suffix else 'mid',samples=20,frame=a['frame'],sky=a['sky'],
                **{field:[round(record[field],2) for record in (a,b)] for field in fields}))
    return comparison

def operation(root,collection='operation',count=30,pairs=12,missing=False):
    runs=[]
    compared=0
    deliveries=[]
    for case in sorted((root/collection).iterdir()):
        if not case.is_dir():continue
        for section,stops in [('north',['ta','io']),('south',['ky'])]:
            folder=case/section
            v=read(folder/'checks.json')
            assert v['case']==case.name and v['section']==section and v['passed'] and not v['errors']
            expected='station-senshu' if section=='north' else 'station-kyoshi'
            low=case.name.startswith(('small-','lite-')) or case.name in ('wide-up','wet-down')
            expected+=('-lite' if low else '')+'.glb.gz'
            requests=[r for r in v['requests'] if r[0].startswith(('station-senshu','station-kyoshi'))]
            assert requests==[[expected,404 if missing else 200]]
            if missing:
                assert v['failure'] and not v.get('glb')
            else:
                assert set(v['glb'])=={expected}
                source=(ASSETS/expected).read_bytes()
                assert v['glb'][expected]['source']==sha(source)
                assert v['glb'][expected]['glb']==sha(gzip.decompress(source))
                deliveries.append(case.name+'/'+section)
            reference=root/'base-menu'/case.name/section/'checks.json'
            paired=case.name.startswith(('pc-','lite-')) and collection!='boarding'
            if paired:
                w=read(reference)
                assert w['passed'] and not w['errors']
                assert v['events'].keys()==w['events'].keys()
                for key,event in v['events'].items():
                    for field in set(event)-DISPLAY:
                        assert event[field]==w['events'][key][field], (case.name,key,field)
            for alias in stops:
                opened=v['events'][alias+'-open']
                steps=v[alias+'-doors']
                assert [e[0] for e in steps]==['arrive','doorOpen','doorWarning','doorClose','doorsClosed','depart']
                assert all(e[1]==STATIONS[alias] for e in steps)
                assert all(a[2]<=b[2] for a,b in zip(steps,steps[1:]))
                assert opened['target']==STATIONS[alias] and abs(opened['error'])<2 and not opened['v']
                assert (opened['service'],opened['kind'],opened['cars'])==('local','commuter-new',4)
                assert opened['side']=='L' and opened['doors']=='open' and opened['phase']=='dwell'
                assert v['events'][alias+'-outside']['camera']=='outside'
                if missing:assert not opened['visible']
                else:assert any(name.startswith('Shell_') for name in opened['visible'])
                for phase in ('closing','closed','departure'):
                    event=v['events'][alias+'-'+phase]
                    if phase=='departure':assert event['doors']=='closed' and event['v']>0
                    else:assert event['doors']==phase and event['v']==0
                for k in ('menu','approach','open','outside','closed','departure'):
                    assert (folder/(alias+'-'+k+'.jpg')).stat().st_size>6000
                if paired:
                    assert all(v[alias+suffix]==w[alias+suffix] for suffix in ('-doors','-log'))
                    compared+=1
                runs.append(dict(case=case.name,station=opened['target'],baseline=paired,
                                 pixels=opened['pixels'],stop=opened['stop'],error=opened['error'],
                                 phaseTimes=[e[2] for e in steps]))
    assert len(runs)==count and compared==pairs
    return dict(stops=len(runs),paired=compared,alsoComparedResponseBody=deliveries,records=runs)

def extras(root):
    return dict(missing=operation(root,'fallback-menu',6,6,True),
                rain=operation(root,'wet-menu',6,0))

def profiles(root):
    """Summarise the two independent section tests without loading a scene."""
    roofs=read(root/'run/rooflines.json')
    lanes=read(root/'run/ramp-floors.json')
    assert len(roofs)==6 and {(r['station'],r['track']) for r in roofs}=={
        (station,track) for station in STATIONS.values() for track in (1,2)}
    for r in roofs:
        a,b=r['ends']
        assert abs(b-a-r['metres'])<.00001 and a<b
        assert r['columns'] and a<=min(r['columns'])<max(r['columns'])<=b
        assert (r['estimate'] is None)==(r['station']=='孝子' and r['track']==2)
    assert len(lanes)==len({(r['station'],r['name']) for r in lanes})==9
    lips=[]
    for r in lanes:
        p=r['profile']
        assert r['width']>=.472 and r['missingMM2']<.0001 and r['maxDeltaMM']<=.05
        assert abs(r['area']-r['width']*(p[-1]['to']-p[0]['from']))<.00002
        assert all(s['faces']>0 and s['from']<s['to'] for s in p)
        for a,b in zip(p,p[1:]):
            assert a['to']==b['from']
            step=round(abs(b['h0']-a['h1'])*1000,6)
            if step:
                assert r['name'].endswith('駅前') and step<=2
                lips.append([r['station'],r['name'],step])
    return dict(columns=sum(len(r['columns']) for r in roofs),lanes=len(lanes),
                floorSegments=sum(len(r['profile']) for r in lanes),
                floorAreaM2=round(sum(r['area'] for r in lanes),3),
                maxHeightDeltaMM=max(r['maxDeltaMM'] for r in lanes),
                missingMM2=sum(r['missingMM2'] for r in lanes),lipsMM=lips)

def ends(root):
    report=read(root/'run/ends.json')
    locations={(station,low,track,direction) for station in STATIONS.values()
               for low in (True,False) for track in (1,2) for direction in (-1,1)}
    assert report['checked']==len(report['result'])==len(locations)
    for row in report['result']:
        locations.remove((row['station'],row['low'],row['track'],row['dir']))
        stair=row['station']=='孝子' and row['dir']==-1
        assert (row['rails'],row['clear'])==((12,34) if stair else (18,9))
    for field,key in [('railSamples','rails'),('openSamples','clear')]:
        assert report[field]==sum(row[key] for row in report['result'])
    assert {r['lite'] for r in report['taxi']}=={True,False}
    assert all(r['gapMM']>=r['centredMM']>=472 for r in report['taxi'])
    assert report['guideSamples']==3534
    assert report['hall']==[dict(low=low,guide=1767,shelfGapMM=64,cabinetGapMM=170 if low else 37)
                           for low in (False,True)]
    return {key:value for key,value in report.items() if key!='result'}

def arrivals(root):
    rows=lines(root/'run/arrivals.log')
    assert rows.pop()=={'menuRuns':16,'groups':8}
    cases={'pc-down','pc-up','lite-down','lite-up','wide-down','wide-up','wet-down','wet-up'}
    records={}
    for row in rows:
        key=row['key']
        assert key in cases
        assert row['low']==(key.startswith('lite-') or key in ('wide-up','wet-down'))
        part='south' if 'wakayamako' in row['route'] else 'north'
        suite='wet-menu' if key.startswith('wet-') else 'operation'
        drive=read(root/suite/key/part/'checks.json')
        for station in row['checks']:
            name=station['name']
            alias=next(k for k,v in STATIONS.items() if v==name)
            opened=drive['events'][alias+'-open']
            times=drive[alias+'-doors']
            assert opened['error']==station['error'] and row['route']==opened['route']
            assert round(times[3][2]-times[1][2],3)==station['duration']
            assert station['sills']==station['doors']==16 and station['trackSigns']>0
            assert 0<station['walking']<=station['waiting'] and station['moving']>0
            assert station['segments']>=station['walking']*2
            p=station['passage']
            assert p['replayed']==station['walking'] and p['observed']==0
            assert p['minSide']>0 and p['minTop']>0
            assert (key,name) not in records
            records[key,name]=station
    assert set(records)=={(key,name) for key in cases for name in STATIONS.values()}
    pairs=[]
    for first,second in [('pc','lite'),('wide','wet')]:
        for direction in ('up','down'):
            for name in STATIONS.values():
                a,b=[records[case+'-'+direction,name] for case in (first,second)]
                # Rain refreshes three real animation frames per picture. Their
                # dt may vary, so an identical operation need not reach the same
                # millimetre or have exactly the same available boarding time.
                # Keep both measured inputs. If equal the full replay must agree.
                same=all(a[k]==b[k] for k in ('error','duration'))
                if same or first=='pc':assert a==b,(first,direction,name,a,b)
                assert all(a[k]==b[k] for k in ('doors','sills','waiting'))
                pairs.append(dict(direction=direction,station=name,rain=first=='wide',
                                  equalInputs=same,errorM=[a['error'],b['error']],
                                  openSeconds=[a['duration'],b['duration']],walking=[a['walking'],b['walking']]))
    totals={field:sum(r[field] for r in records.values())
            for field in ('sills','waiting','walking','segments','samples','moving','trackSigns')}
    return dict(stops=len(records),**totals,pairs=pairs,records=rows,
                minSideM=min(r['passage']['minSide'] for r in records.values()),
                minTopM=min(r['passage']['minTop'] for r in records.values()))

def live(root):
    """Supplemental dry-weather platform camera and observed passenger paths."""
    menu=operation(root,'boarding',12,0)
    rows=lines(root/'run/live.log')
    assert rows.pop()=={'menuRuns':8,'groups':8}
    records=[]
    gaps,steps=[],[]
    for row in rows:
        key=row['key']
        part='south' if 'wakayamako' in row['route'] else 'north'
        folder=root/'boarding'/key/part
        drive=read(folder/'checks.json')
        for station in row['checks']:
            name=station['name']
            alias=next(k for k,v in STATIONS.items() if v==name)
            opened=drive['events'][alias+'-open']
            times=drive[alias+'-doors']
            assert opened['error']==station['error'] and row['route']==opened['route']
            assert round(times[3][2]-times[1][2],3)==station['duration']
            assert abs(opened['error'])<=.3,(key,name,opened['error'])
            series=drive['boarding'][alias]
            phases=['full','walk','slide','shut']
            assert list(series)==phases
            full,walk,slide,shut=(series[k] for k in phases)
            live=station['live']
            assert len(full['journeys'])==live['walking']==shut['arrived']>0
            assert live['segments']==sum(len(j['points'])-1 for j in full['journeys'])
            p=station['passage']
            assert p['replayed']==station['walking'] and p['observed']==live['walking']
            assert station['trackSigns']>0
            assert p['minSide']>0 and p['minTop']>0
            # Check planned arrival times against the actual close event, and
            # check each actor's completion flag in the recorded frames below.
            for trip in full['journeys']:
                assert trip['finish']>trip['start']>=full['time']
                assert abs(trip['finish']-trip['start']-trip['length']/trip['pace'])<1e-6
            seconds=times[3][2]-max(trip['finish'] for trip in full['journeys'])
            assert seconds>0
            assert len(full['sills'])==live['sills']==station['sills']==station['doors']==16
            assert len(slide['sliding'])==4 and walk['walking']>0
            assert [r['open'] for r in series.values()]==[16,16,0,0]
            assert 1.3<full['time']-times[1][2]<1.6
            assert 2<slide['time']-times[3][2]<3.1
            assert times[1][2]<full['time']<walk['time']<times[3][2]<slide['time']<shut['time']
            for phase,item in series.items():
                assert item['station']==name and item['phase']==phase
                assert item['position']==full['position'] and not item['speed']
                assert abs(item['position']-opened['s'])<.0006
                assert item['view']==full['view'] and item['projection']==full['projection']
                assert item['focus']==full['focus']
                assert item['walking']+item['arrived']==live['walking']
                assert (folder/(alias+'-'+phase+'.webp')).stat().st_size>6000
            for sill in full['sills']:
                gaps.append(sill['gap'])
                steps.append(sill['step'])
            records.append(dict(case=key,station=name,error=opened['error'],**live,
                                beforeClose=round(seconds,3),trackSigns=station['trackSigns'],
                                minSideM=p['minSide'],minTopM=p['minTop']))
    assert {(r['case'],r['station']) for r in records}=={
        (key,n) for key in ('pc-down','pc-up','lite-down','lite-up') for n in STATIONS.values()}
    assert len(records)==menu['stops']
    history=root/'run/camera-early/checks.json'
    if history.exists():
        orig=read(history)
        final=read(root/'boarding/lite-up/north/checks.json')
        assert orig['glb']==final['glb'] and orig['ta-doors']==final['ta-doors']
        assert set(orig['boarding'])==set(final['boarding']['ta'])
        for phase,a in orig['boarding'].items():
            b=final['boarding']['ta'][phase]
            assert a['view']!=b['view']
            assert {k:v for k,v in a.items() if k!='view'}=={k:v for k,v in b.items() if k!='view'}
    totals={k:sum(r[k] for r in records) for k in ('sills','walking','segments','trackSigns')}
    return dict(stops=len(records),**totals,gapM=[min(gaps),max(gaps)],stepM=[min(steps),max(steps)],records=records,
                minSideM=min(r['minSideM'] for r in records),minTopM=min(r['minTopM'] for r in records),
                minSecondsBeforeClose=min(r['beforeClose'] for r in records))

def sightlines(root):
    """Count the sign samples and make sure every camera was repeated in both LODs."""
    def check(path,views):
        rows=lines(path)
        total=rows.pop()
        assert total['count']==views*2*35==sum(s['rays'] for s in rows)
        assert total['blocked']==sum(s['occluded'] for s in rows)
        def keys(low):
            return [(r['station'],r['label'],r['eye']) for r in rows if r['lite']==low]
        assert len(keys(True))==views and keys(False)==keys(True)
        assert all(s['rays']==35 and 0<=s['occluded']<=35 for s in rows)
        return keys(True),total
    points,current=check(root/'run/sight.log',22)
    assert current['blocked']==0
    answer={'views':len(points),'current':current}
    if (root/'run/sight-before.log').exists():
        previous,answer['previous']=check(root/'run/sight-before.log',14)
        assert all(p in points for p in previous)
        answer['currentAtPreviousViews']={'count':len(previous)*70,'blocked':0}
    return answer

def release(root):
    """Verify the unmodified production build received gzip bytes at the normal menu."""
    results={}
    for section,asset,aliases in [('north','senshu',['ta','io']),('south','kyoshi',['ky'])]:
        for quality in ('mid','low'):
            key=section+'-'+quality
            folder=root/'release'/key
            row=read(folder/'checks.json')
            assert row['passed'] and row['quality']==quality and not row['errors']
            assert row['source']=='station-'+asset+('-lite' if quality=='low' else '')+'.glb.gz'
            data=(ASSETS/row['source']).read_bytes()
            assert row['bytes']==len(data) and row['sha256']==sha(data) and not row['contentEncoding']
            assert all(x['renderer'] and not x['lost'] for x in row['images'])
            assert [x['start'] for x in row['images']]==[STATIONS[k] for k in aliases]
            assert all((folder/(k+'.jpg')).stat().st_size>6000 for k in aliases)
            results[key]={k:row[k] for k in ['route','bundle','bytes','contentEncoding','images']}
    return results

def corridor(root):
    """Compare all rows, even for tests where both checkouts returned nonzero."""
    folder=root/'run'
    status=dict(s.split() for s in (folder/'corridor-status.txt').read_text().splitlines())
    routes=['kishiwada','kishiwada-up','misaki-wakayamako','misaki-wakayamako-up']
    copies=('baseline','densha')
    def load(prefix,test,status_code=0):
        assert status[prefix+'-'+test]==str(status_code)
        return folder/(prefix+'-'+test+'.log')
    def seats(prefix):
        text=load(prefix,'seating').read_text()
        rows={}
        for route,quality,total,counts in re.findall(r'^([a-z-]+) (full|lite) (\d+) (\{.+\})$',text,re.M):
            parsed=json.loads(counts)
            assert sum(parsed.values())==int(total)
            rows[route+' '+quality]=parsed
        assert set(rows)=={r+' '+q for r in routes for q in ['full','lite']}
        return rows
    before,after=map(seats,copies)
    seating={}
    for key,row in before.items():
        assert row.keys()==after[key].keys()
        changes={k:[v,after[key][k]] for k,v in row.items() if v!=after[key][k]}
        assert changes.keys()<=set(STATIONS.values())
        seating[key]=changes
    def trace(prefix,key):
        text=load(prefix,key+'-clearance',1).read_text()
        count,triangles,samples=map(int,re.search(key+r' local: 違反 (\d+) 群（三角形 (\d+)、標本 (\d+)、',text).groups())
        rows=[s for s in text.splitlines() if s.startswith('  s ')]
        assert count==len(rows)>0 and f'建築限界の違反 {count} 群' in text
        return dict(groups=count,triangles=triangles,samples=samples,
                    locationsHash=sha(('\n'.join(rows)+'\n').encode()))
    clearance={}
    for key in routes:
        a,b=[trace(prefix,key) for prefix in copies]
        assert a==b, (key,a,b)
        clearance[key]=a
    def indexed(f):
        return {r['id']:r for r in lines(f)}
    old,new=[indexed(load(prefix,'road',1)) for prefix in copies]
    assert set(old)==set(routes) and old==new
    a,b,c=[indexed(folder/('roads-'+d+'.log')) for d in ['base','1a','courts']]
    assert a==b and a.keys()==set(routes[-2:]) and c.keys()==set(routes)
    road={}
    for key,stock in old.items():
        current=c[key]
        assert not current['pathBlocks']
        if key in a:
            assert a[key]['allBlocks']==current['allBlocks'] and a[key]['allHoles']==current['allHoles']
            assert a[key]['nearestM']==current['nearestM']
            assert stock['firstHoles']==current['allHoles'][:3]
            assert stock['firstBlocks']==current['allBlocks'][:5]
        assert len(current['allHoles'])==stock['holes'] and len(current['allBlocks'])==stock['blocks']
        road[key]=dict(holes=stock['holes'],blocks=stock['blocks'],nearestStationM=current['nearestM'],
            paths=current['checkedPaths'],blockedPaths=current['pathBlocks'])
    return dict(seatingChanges=seating,road=road,clearance=clearance,
                checkouts=list(copies),exitCodes={key: int(v) for key,v in status.items()})

def pilot(root):
    before,after=[lines(root/('run/pilot-'+file+'.log')) for file in ['base','regression']]
    assert before==after and before[-1]==dict(verified=2,qualities=2,failedAssetFallback=True)
    tests=[r for r in before[:-1] if not r['missing']]
    assert len(tests)==4 and all({s['name'] for s in t['result']}=={'七道','蛸地蔵'} for t in tests)
    checked=[s for t in tests for s in t['boarding']]
    return dict(identical=True,conditions=len(tests),doors=sum(s['doors'] for s in checked),
                boardingSamples=sum(s['samples'] for s in checked))

def geometry(root):
    report=lines(root/'run/ground-check.log')
    assert report[-1]==dict(verified=16,qualities=2,failedAssetFallback=True)
    tests=[r for r in report[:-1] if not r['missing']]
    assert len({(r['id'],r['low']) for r in tests})==len(tests)==32
    # A fresh checkout only needs ground-check.log. Historic captures include
    # targeted runs after extending the gate probes, signage and crossing rails.
    for label,count in (('recheck',4),('directions',2),('kyoshi',4),('treads',4),('refit',4),('tadaoka',12),('primary',4),('panel',4),('taxi',2),('taxi-routes',10),('landing',4)):
        supplement=root/('run/ground-'+label+'.log')
        if not supplement.exists():continue
        extra=lines(supplement)
        assert extra[-1]==dict(verified=count,qualities=2,failedAssetFallback=True)
        revised={(r['id'],r['low']):r for r in extra[:-1] if not r['missing']}
        assert len(revised)==count*2 and revised.keys()<={(r['id'],r['low']) for r in tests}
        if label=='primary':
            # The additional recorded stops must not affect nominal positions.
            assert revised=={(r['id'],r['low']):r for r in tests if r['boarding']}
        for i,row in enumerate(tests):
            now=revised.get((row['id'],row['low']))
            if not now:continue
            assert row['boarding']==now['boarding']
            for a,b in zip(row['result'],now['result'],strict=True):
                changed={'access'} if label=='treads' else {'fixtures','tris','access'}
                if label in ('kyoshi','refit','panel'):
                    assert a['name']==b['name']=='孝子'
                    changed.add('seats')
                if label=='landing':
                    assert a['name']==b['name']=='孝子'
                    assert a['seats']==b['seats'] and a['tris']==b['tris']
                    assert a.get('fixtures')==b.get('fixtures')
                if label=='tadaoka':
                    assert a['name']==b['name'] and b['name'] in ('忠岡','和泉大宮')
                    if a['name']=='忠岡':changed.add('seats')
                    else:assert a==b
                if label.startswith('taxi'):
                    assert a['name']==b['name'] and b['name'] in ('忠岡','和泉大宮')
                    if a['name']=='和泉大宮':
                        changed.add('seats')
                        assert a['seats']['feet']==b['seats']['feet']+2
                    else:assert a==b
                for k in a.keys()-changed:
                    assert a[k]==b[k], (a['name'],k)
                if 'access' in a:
                    if label=='taxi' and a['name']=='和泉大宮':
                        # The street approach turns 286 mm earlier.
                        assert 1<=a['access']['samples']-b['access']['samples']<=2
                    else:assert a['access']['samples']<=b['access']['samples']
            tests[i]=now
    all_stations=[e for r in tests for e in r['result']]
    assert len(all_stations)==56
    assert all(s['seats']['maxGapMM']==0 and s['furniture']['maxGapMM']==0 for s in all_stations)
    landings=[s['landing'] for s in all_stations if s['name']=='孝子']
    assert len(landings)==8 and all(r['samples']==38 for r in landings)
    def extent(key):
        values=[v for r in landings for v in r[key]]
        return [min(values),max(values)]
    join=dict(samples=sum(r['samples'] for r in landings),
              overlapMM=extent('overlapMM'),riseMM=extent('riseMM'))
    assert 1.5<=join['overlapMM'][0]<=join['overlapMM'][1]<=2.5
    assert 0<=join['riseMM'][0]<=join['riseMM'][1]<.5
    full=[e for r in tests for e in r['result'] if 'access' in e]
    assert len(full)==12
    out={}
    for name in STATIONS.values():
        rows=[s for s in full if s['name']==name]
        assert len(rows)==4 and {s['sign'] for s in rows}=={-1,1}
        walk=rows[0]['access']
        assert all(walk[k]==r['access'][k] for r in rows for k in ['samples','steps','edgeRays'])
        steps,flights={'忠岡':(15,3),'和泉大宮':(5,2),'孝子':(21,3)}[name]
        assert walk['steps']==steps and walk['edgeRays']==steps*9+flights*6
        assert all(e['access']['worstEdgeMM']<=.5 for e in rows)
        seats=rows[0]['seats']
        count=sum(seats[k] for k in ('ground','feet','supports'))
        assert all(s['seats']['maxGapMM']==0 and s['furniture']['maxGapMM']==0 for s in rows)
        riders=[x for r in tests for x in r['boarding'] if x['name']==name]
        assert len(riders)==4 and all(r['doors']==16 for r in riders)
        out[name]=dict(probes=count,total=4*count,perCondition=seats,
                       fixture=rows[0]['fixtures'],furniture=rows[0]['furniture'],
                       access=walk,worstEdgeMM=max(s['access']['worstEdgeMM'] for s in rows),
                       worstAbsMM=max(s['seats']['worstAbsMM'] for s in rows),
                       thresholds=sum(x['doors'] for x in riders)*3,
                       boardingSamples=sum(x['samples'] for x in riders))
    areas=0
    visited=0
    for quality,lite in [('mid',False),('low',True)]:
        sites=lines(root/('run/sites-'+quality+'.log'))
        extra=root/('run/sites-kyoshi-'+quality+'.log')
        if extra.exists():
            latest=lines(extra)
            assert len(latest)==4 and all(x['name']=='孝子' for x in latest)
            sites=[x for x in sites if x['name']!='孝子']+latest
        expected={(r['id'],e['name']) for r in tests if r['low']==lite for e in r['result']}
        assert len(sites)==len(expected) and {(s['id'],s['name']) for s in sites}==expected
        assert all(s['hits']==0 and s['checked']>0 for s in sites)
        areas+=sum(s['volumes'] for s in sites)
        visited+=sum(s['checked'] for s in sites)
    return dict(stations=out,crossingLanding=join,conditions=len(tests),volumes=areas,visitedMeshInstances=visited,
                contactPoints=sum(v['total'] for v in out.values()),
                allRoutePoints=sum(s['seats'][k] for s in all_stations for k in ('ground','feet','supports')),
                treadRays=sum(s['access']['edgeRays'] for s in full),
                accessSamples=sum(s['access']['samples'] for s in full),
                thresholds=sum(v['thresholds'] for v in out.values()),
                boardingSamples=sum(s['samples'] for r in tests for s in r['boarding']),
                movingSamples=sum(s['moving'] for r in tests for s in r['boarding']))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    modes={'geometry':geometry,'frames':frames,'operation':operation,'performance':performance,'corridor':corridor,'extras':extras,'pilot':pilot,
           'sightlines':sightlines,'release':release,'ends':ends,'arrivals':arrivals,'profiles':profiles,'live':live}
    parser.add_argument('--only',choices=modes,nargs='+')
    args=parser.parse_args()
    selected=args.only or ['geometry','frames','operation']
    if not args.only and (args.directory/'run/sight.log').exists():selected.append('sightlines')
    if not args.only and (args.directory/'run/ends.json').exists():selected.append('ends')
    if not args.only and (args.directory/'run/ramp-floors.json').exists():selected.append('profiles')
    if not args.only and (args.directory/'run/arrivals.log').exists():selected.append('arrivals')
    if not args.only and (args.directory/'run/live.log').exists():selected.append('live')
    if not args.only and (args.directory/'release').is_dir():selected.append('release')
    if not args.only and (args.directory/'run/pilot-base.log').exists():selected.append('pilot')
    if not args.only and (args.directory/'fallback-menu').is_dir():selected.append('extras')
    if not args.only and (args.directory/'perf/views.json').exists():selected.append('performance')
    if not args.only and (args.directory/'run/corridor-status.txt').exists():selected.append('corridor')
    print(json.dumps({k:modes[k](args.directory) for k in selected},ensure_ascii=False,indent=2))
