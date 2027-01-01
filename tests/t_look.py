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
        for lang in('',):
            c=b.new_context(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,service_workers='block'); g=c.new_page(); errs=[]; miss=[]
            g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.on('response',lambda r:miss.append(r.url) if r.status>399 else None)
            k=f'{w}{lang}'; fits=lambda:g.evaluate('document.documentElement.scrollWidth<=innerWidth')
            g.goto(B+(lang or '/')); g.wait_for_timeout(700)
            first=g.locator('.open-n h2').inner_text(); g.locator('.open-c button').nth(1).click(); g.wait_for_timeout(900); t(k+' choose',first!=g.locator('.open-n h2').inner_text())
            x=w*.75 if not lang else w*.25; y=h*.35; g.mouse.move(x,y); g.mouse.down(); g.mouse.move(w-x,y,steps=4); g.mouse.up(); g.wait_for_timeout(900); t(k+' swipe',g.locator('.open-c button').nth(2).get_attribute('aria-pressed')=='true' and '/products/' not in g.url)
            a=g.locator('.open-t .btn').bounding_box(); t(k+' button on screen',a['y']+a['height']<=h); t(k+' one h1',g.locator('h1').count()==1); t(k+' fits',fits())
            bq=g.evaluate("(()=>{const r=document.querySelector('.open-p img').getBoundingClientRect();return [r.left+r.width/2,Math.min(r.height,r.width*1.25)]})()"); t(f'{k} large picture {bq}',bq[1]>h*.38 and (w>800 or abs(bq[0]-w/2)<4))
            box=lambda q:g.locator(q).first.bounding_box(); n2,c2=box('.open-t .btn'),box('.open-c'); t(k+' nothing on top of the button',n2['y']+n2['height']<=c2['y']+2 or n2['x']+n2['width']<=c2['x'] or c2['x']+c2['width']<=n2['x'])
            g.evaluate("document.querySelector('.wide').scrollIntoView({behavior:'instant'})"); g.wait_for_timeout(300); z=g.locator('.wide h2').inner_text(); g.locator('.wide-c button').nth(1).click(); g.wait_for_timeout(1500); t(k+' wide picture',g.locator('.wide h2').inner_text()!=z and g.evaluate("(i=>i.complete&&i.naturalWidth>700)(document.querySelector('.wide li.on img'))"))
            g.locator('.wall button').nth(2).click(); g.wait_for_timeout(300); a0=g.locator('.look img').get_attribute('src'); g.keyboard.press('ArrowRight'); g.wait_for_timeout(200); t(k+' photo opens and moves',g.locator('.look img').get_attribute('src')!=a0); g.keyboard.press('Escape'); g.wait_for_timeout(200); t(k+' photo closes',g.locator('.look').count()==0)
            for i,f in enumerate((.02,.36,.63,.97)):
                g.evaluate(f"(()=>{{const e=document.querySelector('.closer');scrollTo({{top:e.offsetTop+(e.offsetHeight-innerHeight)*{f},behavior:'instant'}})}})()"); g.wait_for_timeout(500)
                t(f'{k} close {i}',g.locator('.closer li.on').count()==(1 if i else 0))
            g.locator('.hands-s li button').nth(3).click(); g.wait_for_timeout(300); t(k+' real photo',g.locator('.hands-p img').nth(3).get_attribute('class')=='on' and g.locator('.hands-p .on').count()==1)
            g.evaluate("document.querySelector('.bento').scrollIntoView()"); g.wait_for_timeout(500); t(k+' favourites have size',g.evaluate("[...document.querySelectorAll('.bento img')].every(i=>i.offsetHeight>120)"))
            t(k+' links',g.evaluate("[...document.querySelectorAll('main a')].every(a=>a.getAttribute('href'))"))
            g.goto(B+lang+'/products/'+g.evaluate("fetch('/api/catalog').then(r=>r.json()).then(d=>d.products.find(p=>p.sku=='E-12').slug)")); g.wait_for_timeout(700)
            v=g.locator('.art-v').bounding_box(); t(k+' views on screen',v['y']+v['height']<=h)
            g.locator('.art-b').click(); g.wait_for_timeout(200); t(k+' zoom',g.locator('.zoomed').count()==1); g.locator('.art-b').click(); t(k+' zoom out',g.locator('.zoomed').count()==0)
            g.locator('.art-b').focus(); g.keyboard.press('Enter'); t(k+' zoom by keyboard',g.locator('.zoomed').count()==1)
            for i in(1,0): g.locator('.art-v button').nth(i).click()
            g.fill('#pd-day','2027-06-18'); g.wait_for_timeout(200); t(k+' ticket',g.locator('.ticket').count()==1); g.fill('#pd-day','2020-06-18'); g.wait_for_timeout(200); t(k+' no ticket for the past',g.locator('.ticket').count()==0 and g.locator('.dc-say.past').count()==1)
            t(k+' product fits',fits())
            (g.locator('.bar .btn') if w<=800 else g.locator('.pd-say .btn.big').first).click(); g.wait_for_timeout(400); t(k+' in the bag',g.locator('.bag .ln').count()==1)
            t(k+' no errors '+str(errs[:2])+str(miss[:2]),not errs and not miss); c.close()
    c=b.new_context(viewport=dict(width=1200,height=800)); g=c.new_page(); import re
    for u in('/','/brides','/wedding','/fatiha','/bouquets','/checkout','/track','/faq','/help/returns','/mirror','/new-cairo'):
        r=g.goto(B+u); g.wait_for_timeout(500); x=g.evaluate('document.body.innerText'); t('only English '+u+' '+str(re.findall('[\u0600-\u06ff]+',x)[:3]),r.ok and not re.search('[\u0600-\u06ff]',x))
    g.goto(B+'/ar/wedding'); g.wait_for_timeout(500); t('the Arabic address goes to English',g.url==B+'/wedding' and g.evaluate('document.documentElement.lang')=='en')
    g.goto(B+'/brides'); g.wait_for_timeout(500); t('all photos there',g.locator('.wall img').count()==54); t('each described',g.evaluate("[...document.querySelectorAll('.wall img')].every(i=>i.alt.length>8)")); c.close()
    c=b.new_context(viewport=dict(width=390,height=844),reduced_motion='reduce'); g=c.new_page(); g.goto(B+'/'); g.wait_for_timeout(500); t('calm: all three looks shown',g.evaluate("[...document.querySelectorAll('.closer li')].every(x=>getComputedStyle(x).opacity==='1')") and g.evaluate("document.querySelector('.closer').offsetHeight")<2200); g.locator('.closer').screenshot(path='/tmp/calm.png')
    c=b.new_context(viewport=dict(width=390,height=844),java_script_enabled=False); g=c.new_page(); g.goto(B+'/'); t('words without script',g.locator('.open-n h2').inner_text()!='' and g.locator('.bento a').count()>3)
    b.close()
print('LOOK done',n,'failed',bad)
