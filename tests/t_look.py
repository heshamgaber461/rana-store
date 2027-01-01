# The stage, the close look, the bouquet in her hands and the bouquet page, by mouse, finger and keyboard.
import sys
from playwright.sync_api import sync_playwright
B=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8795'
n=bad=0
def t(name,v):
    global n,bad; n+=1
    if not v: bad+=1; print('FAILED',name)
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h,touch in((1440,860,False),(1024,768,False),(768,1024,True),(390,844,True),(360,640,True)):
        for lang in('','/ar'):
            c=b.new_context(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,service_workers='block'); g=c.new_page(); errs=[]; miss=[]
            g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.on('response',lambda r:miss.append(r.url) if r.status>399 else None)
            k=f'{w}{lang}'; fits=lambda:g.evaluate('document.documentElement.scrollWidth<=innerWidth')
            g.goto(B+(lang or '/')); g.wait_for_timeout(700)
            first=g.locator('.open-n h2').inner_text(); g.locator('.open-x').click(); g.wait_for_timeout(900); second=g.locator('.open-n h2').inner_text(); t(k+' next',first!=second)
            bg=lambda q:g.evaluate(f"getComputedStyle(document.querySelector('{q}')).backgroundColor"); t(k+' header follows the room',bg('.head')==bg('.open'))
            x=w*.7 if not lang else w*.3; y=h*.45; g.mouse.move(x,y); g.mouse.down(); g.mouse.move(w-x,y,steps=4); g.mouse.up(); g.wait_for_timeout(900); t(k+' swipe',g.locator('.open-c button').nth(2).get_attribute('aria-pressed')=='true' and '/products/' not in g.url)
            a=g.locator('.open-n .btn').bounding_box(); t(k+' button on screen',a['y']+a['height']<=h); t(k+' one h1',g.locator('h1').count()==1); t(k+' fits',fits())
            for i,f in enumerate((.02,.36,.63,.97)):
                g.evaluate(f"(()=>{{const e=document.querySelector('.closer');scrollTo({{top:e.offsetTop+(e.offsetHeight-innerHeight)*{f},behavior:'instant'}})}})()"); g.wait_for_timeout(500)
                t(f'{k} close {i}',g.locator('.closer li.on').count()==(1 if i else 0))
            z=g.locator('.hands-b').get_attribute('src'); g.locator('.hands-s li button').nth(3).click(); g.wait_for_timeout(300); t(k+' hands',g.locator('.hands-b').get_attribute('src')!=z)
            t(k+' white header lower',bg('.head')=='rgb(255, 255, 255)')
            t(k+' links',g.evaluate("[...document.querySelectorAll('main a')].every(a=>a.getAttribute('href'))"))
            g.goto(B+lang+'/products/'+g.evaluate("fetch('/api/catalog').then(r=>r.json()).then(d=>d.products.find(p=>p.sku=='E-12').slug)")); g.wait_for_timeout(700)
            v=g.locator('.art-v').bounding_box(); t(k+' views on screen',v['y']+v['height']<=h)
            g.locator('.art-b').click(); g.wait_for_timeout(200); t(k+' zoom',g.locator('.zoomed').count()==1); g.locator('.art-b').click(); t(k+' zoom out',g.locator('.zoomed').count()==0)
            g.locator('.art-b').focus(); g.keyboard.press('Enter'); t(k+' zoom by keyboard',g.locator('.zoomed').count()==1)
            for i in(1,2,0): g.locator('.art-v button').nth(i).click()
            g.fill('#pd-day','2027-06-18'); g.wait_for_timeout(200); t(k+' ticket',g.locator('.ticket').count()==1); g.fill('#pd-day','2020-06-18'); g.wait_for_timeout(200); t(k+' no ticket for the past',g.locator('.ticket').count()==0 and g.locator('.dc-say.past').count()==1)
            t(k+' product fits',fits())
            (g.locator('.bar .btn') if w<=800 else g.locator('.pd-say .btn.big').first).click(); g.wait_for_timeout(400); t(k+' in the bag',g.locator('.bag .ln').count()==1)
            t(k+' no errors '+str(errs[:2])+str(miss[:2]),not errs and not miss); c.close()
    c=b.new_context(viewport=dict(width=390,height=844),reduced_motion='reduce'); g=c.new_page(); g.goto(B+'/'); g.wait_for_timeout(500); t('calm: all three looks shown',g.evaluate("[...document.querySelectorAll('.closer li')].every(x=>getComputedStyle(x).opacity==='1')") and g.evaluate("document.querySelector('.closer').offsetHeight")<2200); g.locator('.closer').screenshot(path='/tmp/calm.png')
    c=b.new_context(viewport=dict(width=390,height=844),java_script_enabled=False); g=c.new_page(); g.goto(B+'/'); t('words without script',g.locator('.open-n h2').inner_text()!='' and g.locator('.bento a').count()>3)
    b.close()
print('LOOK done',n,'failed',bad)
