"""Print, run or compare repeatable Namba captures. See docs/namba/README.md.

Examples:
  python3 tools/namba/matrix.py ride --tag public --port 5770 --run
  python3 tools/namba/matrix.py ride --tag branch --port 5771 --run --reference public
  python3 tools/namba/matrix.py fixed --tag branch --reference public
"""
from pathlib import Path
import argparse,json,os,subprocess,sys
from compare import compare,read,check_pose

handset="""
capital nose rails frog fanplan trace1 trace2 windshield switchview forelock hallroof southernend
hallroofplan end43 sun43 cross43 cab43 rail43 switch43 south43 gravel northpark canyon southbowl
entrance jerdeaerial roofpark plan parkseast gardenrail cinemawall cinemaplan jerde hotel shikitsu
hall eastoffice masters shikitsuplan ekikan display gardenhouses street junction flyover loop
loopback loopplan underloop ebisuarch koyaside ebisu kizu ebisuground pool court gym schooltrace
schoolplan shinplan jrwest jrfront jrgarden jrair jreast roof stationedge gallery p4 p3 overhead
underside loopwest transfer jrcanopy jrtracks westentrance eastwalk stationstreet
"""
desktop=handset+"""
project2 r25east westgrid arena westarc mallwest r25plan r25road jrwestroad r516 r25west gate
hoteltrace facade hiroba clock northgate walkhead approach join steps doorway stationarc dekplan
corner fins forecourt northend eastend highway terminalplan leafbank frontsteps parksdoor plantdeck
hotelcorner avenuestreet boulevard shikitsucross westcross southhotel stationfront railend cityside
shinnorth eastmarket neardesk platformline lowertransfer westfleet deckedge overpark
foodlane yatai sankaku eastwall crossunder southcourt westtaxi wedge eastflights eastgrade eastsky
eaststep roundflats tilefront towerpair roofcurve streetcorner honmarch redcorner westcurb vendorrow westroof
nipponcourt nipponfront nipponroof nippongate
"""
fixed={
    'pc-downshortparkfixed':'driveplan driveview driveport drivefoot emiplan emiline emiplay emihall emipitch emifence',
    'pc-downhallfixed':'gap6 roof6 aisle5 sixfit westedge lastedge parkface parkvents parkdown',
    'pc-downdetailfixed':'blade crossplate',
    'pc-downshortfixed':desktop,
    '393-downshortfixed':handset,
    '320-downshortnightfixed':handset,
    'record-downshortfixed':'windshield switchview project2 jerdeaerial jerde loopplan shikitsuplan schooltrace shinplan',
    'record-downshorteveningfixed':'windshield switchview project2',
    'map-downshortfixed':'map3 map4 map5 map6 map7',
    'museum-downshortfixed':'museum leafbank frontsteps plantdeck',
    'plaza-downshortfixed':'innrow bridgeface westpier spanframe jrverge tracktop',
    'facade-downshortfixed':'hanazono curbside',
    'brick-downshortfixed':'cornerphoto cinemaphoto cinemaentry',
    'pc-upshortlimitedfixed':'boardcab boardfoot boardrear',
    'plaza-downfrontfixed':'hirobaref nansan nansanplan midosuji frontplan northwalk arcadefront',
    'pc-downshortgatefixed':'stationaisle ticketapproach cityunder cityback cityinside cityroof cityblocks',
    '393-downshortgatefixed':'stationaisle ticketapproach cityunder citystreet cityroof',
    '320-downshortgatenightfixed':'stationaisle ticketapproach cityunder citystreet cityinside',
    'plaza-downnorthfixed':'hirobawide eventgate plazatree',
    'facade-downnorthfixed':'skyref skypedestal',
    'naka-downshortcityfixed':'cityref citystreet cityunder',
}
# "lite" in a case name selects fewer stops for photographs. It does
# not set the render quality. The device, "mid" or "high" selects it.
groups={
    'crossings':[device+'-hamadera'+direction for direction in ['return','forward'] for device in ['pc','393']],
    'ride':('pc-down pc-up 393-down 320-up 393-upnight 320-downnightlitenative land-downlitenative '
            'pc-downeveninglite pc-upnightlite pc-downhighlite pc-hamadera 393-hamadera photo-downphoto8').split(),
    'reduced':['320-downnightlite','land-downlite'],
    'roof':['320-downroofnative','320-downroofnightnative'],
    'fixed':list(fixed),
    'front':['pc-downformation','393-downformation'],
    'entry':['pc-downentry','393-downentry','320-upentry','land-downentry'],
    'cameras':['pc-downcamtest','pc-upcamtest'],
    'fallback':['393-downfallbacklite'],
    'timing':['pc-downmeasure','393-downmeasure']
}

def capture(root,tag,port,key,record_lod=False):
    device,case=key.split('-',1)
    views=','.join(fixed.get(key,'').split())
    env=dict(os.environ,QA_OUT=str(root),NM_VIEWS=views,NM_LOD='',NM_PROFILE='',NM_PARITY='',NM_STABILITY='',NM_BEDS='',NM_CHECK_MOUNT='')
    if record_lod and key=='pc-upshortlimitedfixed':env['NM_CHECK_MOUNT']='1'
    if record_lod and not any(v in case for v in ['hamadera','fallback','measure']):
        env['NM_BEDS']='1'
    if record_lod and key in ('pc-downshortfixed','393-downshortfixed'):
        env['NM_LOD']='1'
    if key in groups['timing']:
        env.update(NM_PROFILE='origin,switch,gardens,station2',NM_SAMPLES='20',NM_WARMUP='3')
    if key in groups['roof']+['pc-down','393-down','photo-downphoto8']:
        env['NM_STABILITY']='1'
    subprocess.run([sys.executable,Path(__file__).with_name('run.py'),str(port),tag,device,case],
                   env=env,check=True)
    folder=root/tag/key
    _,_,rows=read(folder)
    if views:assert {r['name']for r in rows}==set(views.split(',')),key
    if key not in groups['cameras']:
        for r in rows:check_pose(r,folder)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('groups',nargs='+',choices=list(groups))
    parser.add_argument('--tag',required=True)
    parser.add_argument('--port',type=int)
    parser.add_argument('--only',nargs='+',help='device-case names within the groups')
    parser.add_argument('--run',action='store_true')
    parser.add_argument('--lod',action='store_true',help='probe the installed city at the end of PC and 393 fixed sessions')
    parser.add_argument('--reference',help='reference tag within QA_OUT')
    args=parser.parse_args()
    root=Path(os.environ.get('QA_OUT','out/namba'))
    if args.run and not args.port:parser.error('--run needs a Vite port')
    if args.tag==args.reference:parser.error('choose different reference and candidate tags')
    keys=[k for g in args.groups for k in groups[g]]
    if args.only:
        if set(args.only)-set(keys):parser.error('unknown case for these groups')
        keys=args.only
    assert len(keys)==len(set(keys))
    for key in keys:
        print(key,len(fixed[key].split())if key in fixed else 'moving',flush=True)
        if args.run:capture(root,args.tag,args.port,key,args.lod)
        if not args.reference:continue
        assert key not in groups['fallback']+groups['cameras'],'standalone tests'
        folder=root/args.tag/key
        result=compare(root/args.reference/key,folder,require_city=True)
        if key in groups['roof']+['pc-down','393-down','photo-downphoto8']:
            subprocess.run([sys.executable,Path(__file__).with_name('stability.py'),folder,
                            '--reference',root/args.reference/key],check=True)
        (folder/'comparison.json').write_text(json.dumps(result,ensure_ascii=False,indent=1)+'\n')
        print({k:v for k,v in result.items() if k!='pairs'},flush=True)

if __name__=='__main__':
    main()
