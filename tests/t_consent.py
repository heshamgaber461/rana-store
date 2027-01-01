# The visitor's answer about counting, the language links, the opening pictures and wrong addresses.
import sys, json
from playwright.sync_api import sync_playwright
B=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8795'
n=0
def t(name,v):
    global n; n+=1
    if not v: print('FAILED',name)
with sync_playwright() as p:
    b=p.chromium.launch()
    def ctx(**k):
        c=b.new_context(viewport=dict(width=k.pop('w',1200),height=k.pop('h',850)),service_workers='block',**k); g=[]
        c.route('**/*',lambda r:(g.append(r.request.url),r.fulfill(status=200,content_type='text/javascript',body='')) if 'googletagmanager' in r.request.url or 'google-analytics' in r.request.url else r.continue_())
        def cat(r):
            x=r.fetch(); d=x.json(); d['settings']['tracking']={'ga4':'G-TEST12345'}; r.fulfill(response=x,json=d)
        c.route('**/api/catalog',cat); return c,g
    c,g=ctx(); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ydrat' in m.text else None)
    pg.goto(B+'/'); pg.wait_for_timeout(1200); t('not on the first screen',pg.locator('.ck').count()==0); pg.evaluate('scrollTo(0,1600)'); pg.wait_for_timeout(500)
    t('asked',pg.locator('.ck').count()==1); t('nothing before an answer',not g and not c.cookies()); t('no error '+str(errs),not errs)
    t('languages',pg.locator('link[hreflang]').count()==3); pg.screenshot(path='/tmp/ck-en.png')
    pg.click('.nav a[href="/wedding"]'); pg.wait_for_timeout(500); t('languages follow the page',pg.get_attribute('link[hreflang=ar]','href').endswith('/ar/wedding'))
    pg.click('.ck .btn:not(.ghost)'); pg.wait_for_timeout(600)
    t('counts after yes',any('G-' in u for u in g)); t('bar gone',pg.locator('.ck').count()==0)
    d=pg.evaluate("window.dataLayer.map(x=>[x[0],x[1],(x[2]||{}).page_location])"); t('only this page '+str(d),not any(x[0]=='event' and x[1]=='page_view' for x in d))
    pg.goto(B+'/faq'); pg.wait_for_timeout(900); t('remembered',pg.locator('.ck').count()==0 and len([u for u in g if 'gtag' in u])==2)
    pg.evaluate("document.cookie='_ga=1;path=/'"); pg.click('.foot-z button'); pg.wait_for_timeout(300); k=len(g); pg.click('.ck .ghost'); pg.wait_for_timeout(1500)
    t('a yes can be taken back',len(g)==k and not [x for x in c.cookies() if x['name']=='_ga'] and pg.locator('.ck').count()==0); c.close()
    c,g=ctx(w=375,h=740); pg=c.new_page(); pg.goto(B+'/ar'); pg.wait_for_timeout(1000); pg.evaluate('scrollTo(0,1600)'); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/ck-ar.png'); pg.click('.ck .ghost'); pg.goto(B+'/ar/bouquets'); pg.wait_for_timeout(900); t('no means no',not g and pg.locator('.ck').count()==0); t('width',pg.evaluate('document.documentElement.scrollWidth<=innerWidth')); c.close()
    c,g=ctx(); pg=c.new_page(); pg.goto(B+'/order/RG-1?k=x'); pg.wait_for_timeout(900); t('order page asks nothing',not g and pg.locator('.ck').count()==0); c.close()
    # pictures that never arrive: the slider stays on the first
    c=b.new_context(viewport=dict(width=1200,height=850),service_workers='block'); gate=[True]
    c.route('**/catalog/f-02*',lambda r:r.abort() if gate[0] else r.continue_()); pg=c.new_page(); pg.goto(B+'/'); pg.wait_for_timeout(8500)
    t('waits for the picture',pg.get_attribute('.open-c button:first-child','aria-pressed')=='true'); c.close()
    c=b.new_context(viewport=dict(width=1200,height=850)); pg=c.new_page(); pg.goto(B+'/'); pg.wait_for_timeout(9000)
    t('moves when ready',pg.get_attribute('.open-c button:nth-child(2)','aria-pressed')=='true'); t('pictures described',pg.evaluate("[...document.querySelectorAll('.open-p img, .film img')].every(i=>i.alt.length>10)")); c.close()
    pg=b.new_page(); r=pg.goto(B+'/no-such-page'); pg.wait_for_timeout(900); t('wrong address',r.status==404 and pg.locator('main h1').inner_text()!='' and 'noindex' in pg.get_attribute('meta[name=robots]','content'))
    b.close()
print('CONSENT done',n)
