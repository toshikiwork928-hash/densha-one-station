"""New-profile dispatch and actual user control probes for run.py.

No stored selection. Go through all visible chooser controls and use
trusted key or pointer events for power and the camera cycle. Physics
is ticked at a fixed cadence, including the built-in driving aid after
the first manual departure, so this is not a real-time measurement.
"""
def press(t,mobile,selector):
    x=t.locator(selector)
    x.scroll_into_view_if_needed()
    if mobile:x.tap()
    else:x.click()

def select(t,mobile,route,service,first,last,log,production=False):
    ready="window.__densha?.assetsReady && window.__qa && window.tick && document.querySelector('#go:enabled')"
    if production:ready="document.querySelector('#go:enabled')"
    t.wait_for_function(ready,polling=250)
    def choose(key,label):
        selector='button[data-'+key+'="'+label+'"]'
        item=t.locator(selector)
        is_on=item.get_attribute('aria-pressed')=='true'
        log('control',key,label,'current' if is_on else 'choose')
        if not is_on:
            if key in ['section','dir']:
                with t.expect_navigation(wait_until='domcontentloaded'):
                    press(t,mobile,selector)
            else:press(t,mobile,selector)
            t.wait_for_function(ready,polling=250)
        assert t.locator(selector).get_attribute('aria-pressed')=='true'
    choose('section','north')
    choose('dir',route)
    choose('service',service)
    names=[]
    for key,label in [('from',first),('to',last)]:
        sel=t.locator('select[data-range="'+key+'"]')
        if sel.locator('option:checked').text_content()!=label:
            sel.select_option(label=label)
        names.append(sel.locator('option:checked').text_content())
    if production:
        selected=[t.locator('button[data-'+key+'][aria-pressed="true"]').get_attribute('data-'+key)
                  for key in ('dir','service')]
    else:selected=t.evaluate('()=>[__densha.route.id,__densha.state.sel.service]')
    assert selected+names==[route,service,first,last],(selected,names)
    return selected+names

def departure(t,mobile,log):
    def snap():return t.evaluate('()=>entryState()')
    initial=snap()
    assert initial['state']=='dwell' and initial['doors']=='open',initial
    closed=t.evaluate('()=>waitEntryDoors()')
    assert closed['doors']=='closed' and closed['s']==initial['s'] and closed['v']==0,closed
    taps=[]
    def set_notch(target):
        state=snap()
        action,key,step=('up','ArrowUp',1) if target>state['notch'] else ('down','ArrowDown',-1)
        for i in range(max(0,(target-state['notch'])*step)):
            before=snap()
            if mobile:press(t,True,'#touch [data-k="'+action+'"]')
            else:t.keyboard.press(key)
            after=snap()
            assert after['notch']==before['notch']+step,(before,after)
            taps.append([action,after['notch']])
    def advance(frames,label):
        state=t.evaluate('n=>manualEntryDrive(n)',frames)
        assert state['speed']==int(state['v']*3.6) and state['notchLabel']==label,state
        assert state['doors']=='closed' and state['closedLamp'],state
        return state
    set_notch(4)
    set_notch(3)
    moved=advance(96,'P3')
    assert moved['v']>0 and moved['s']>initial['s']+.1 and moved['state']=='run' and moved['notch']==3,moved
    set_notch(0)
    coast=advance(23,'N')
    set_notch(-3)
    brake=advance(24,'B3')
    assert 0<brake['v']<coast['v'] and brake['s']>coast['s']>moved['s'],(moved,coast,brake)
    set_notch(3)
    log('manual',taps,'speeds',[s['speed'] for s in (moved,coast,brake)])
    cameras=[]
    for i in [1,2,3,4,0]:
        if mobile:press(t,True,'#touch [data-k="cam"]')
        else:t.keyboard.press('v')
        view=t.evaluate('()=>stepEntryView()')
        assert view['mode']==i,view
        cameras.append(view)
    return dict(initial=initial,closed=closed,moved=moved,coast=coast,brake=brake,taps=taps,views=cameras,
                input='pointer' if mobile else 'keyboard')

def replay(t,mobile,out):
    if mobile:press(t,True,'#replayBtn')
    else:t.keyboard.press('r')
    a=t.evaluate('()=>sampleReplay()')
    assert a['mode']=='replay' and a['s1']>a['s0'] and not a['lost'],a
    t.screenshot(path=str(out/'replay.png'))
    t.evaluate('()=>endReplay()')
    assert t.evaluate("()=>__densha.cameraMode==='cab'&&__densha.state.state==='result'")
    return a
