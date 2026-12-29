import json,math
R='/private/tmp/claude-501/s/327389512038/scratchpad/canvas/project/'
P=['I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach.','I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary.','I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close.']
SAID='This is the line I needed today. I’ve been busy, but not with much I’d call living.'
HS=[20,44,62,36,78,52,90,64,40,72,100,58,34,66,84,48,28,56,92,70,38,60,80,46,30,68,54,88,42,24]
PLUS='<svg aria-hidden="true" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M14 5v18M5 14h18"></path></svg>'
PLAY='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M5 2l13 8-13 8z"></path></svg>'
def btn(label,css,inner=None):
    a=f' aria-label="{label}"' if inner else ''
    return f'<button{a} style="border: 0; cursor: pointer; {css}">{inner or label}</button>'
def nav(bg,ink,font,on):
    o=''
    for i,t in enumerate(['Library','Moments','Journey']):
        o+=btn(t,f'height: 48px; padding: 0 16px; border-radius: 24px; font: 700 16px {font}; '+(on if i==0 else f'background: transparent; color: {ink}'))
    return f'<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 80px; padding: 0 16px 14px; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; background: {bg}">{o}</div>'
def head(font,size,ink,extra=''):
    return f'<div style="position: absolute; left: 22px; right: 10px; top: 32px; height: 56px; display: flex; align-items: center; justify-content: space-between; color: {ink}"><h1 style="margin: 0; font: {size} {font}; {extra}">Library</h1>'+btn('Add a book',f'width: 52px; height: 52px; background: transparent; color: {ink}',PLUS)+'</div>'
def bars(c,h,gap=3):
    return f'<span aria-hidden="true" style="flex: 1; height: {h}px; display: flex; align-items: center; gap: {gap}px">'+''.join(f'<span style="flex: 1; height: {x}%; border-radius: 2px; background: {c}"></span>' for x in HS)+'</span>'
def reader(paper,ink,hi,font,mark,panel,ui,size=19):
    ps=''.join(f'<p style="margin: 0 0 10px; text-align: justify; hyphens: auto">'+(f'<span style="background: {hi}">{t}</span>' if i==0 else t)+'</p>' for i,t in enumerate(P))
    return f'<div style="position: relative; width: 390px; height: 844px; overflow: hidden; border-radius: 36px; background: {paper}; color: {ink}"><div style="position: absolute; left: 36px; right: 36px; top: 64px; font: 400 {size}px/1.6 {font}">{ps}</div>{mark}{panel}</div>'
def page(name,title,fonts,lib,read,css=''):
    open(R+name,'w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fonts}&display=swap">
<style>
body{{margin:0}}
</style>
</helmet>
<div style="width: 800px; height: 844px; display: flex; gap: 20px">
{lib}
{read}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":800,"height":844}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
''')
def phone(bg,ink,font,inner): return f'<div style="position: relative; flex: none; width: 390px; height: 844px; overflow: hidden; border-radius: 36px; background: {bg}; color: {ink}; font-family: {font}">{inner}</div>'

# 1 Strata
A='Antonio, sans-serif'; F='Figtree, sans-serif'
bk=[('The Time Machine',100,52,'#FFD84A','#17130F','#F2BE12',[54,68]),('Walden',27,316,'#2F49FF','#FFFFFF','#1B2FD0',[8,16,24]),('Moby-Dick',41,92,'#FF6A3D','#17130F','#F04E1C',[6,22,38]),('Frankenstein',100,62,'#FFB3D1','#17130F','#F78DB7',[51]),('Middlemarch',8,142,'#18794F','#FFFFFF','#0F5C3F',[5])]
o='<div style="position: absolute; left: 0; right: 0; top: 100px">'
for t,p,h,b,i,r,g in bk:
    big=t=='Walden'
    o+=f'<div style="position: relative; height: {h}px; overflow: hidden; background: {b}; color: {i}"><div aria-hidden="true" style="position: absolute; left: 0; top: 0; bottom: 0; width: {p}%; background: {r}"></div><div style="position: relative; padding: 0 22px; height: {96 if big else h}px; display: flex; align-items: center; justify-content: space-between"><span style="font: 700 {60 if big else round(17+h/7)}px/1 {A}">{t}</span><span style="font: 700 16px {F}">{"Finished" if p==100 else str(p)+"%"}</span></div>'
    if big: o+=f'<div style="position: relative; padding: 0 22px; font: 600 16px/1.45 {F}">Henry David Thoreau<br>4 h 10 min left, 3 moments<br>'+btn('Keep reading',f'margin-top: 20px; height: 54px; padding: 0 28px; border-radius: 27px; background: #fff; color: #1B2FD0; font: 700 17px {F}')+'</div>'
    o+=''.join(f'<span aria-hidden="true" style="position: absolute; left: {x}%; bottom: {14 if big else 6}px; width: {16 if big else 10}px; height: {16 if big else 10}px; background: {"#FFD84A" if big else i}; transform: rotate(45deg)"></span>' for x in g)+'</div>'
o+='</div>'
lib=phone('#17130F','#fff',F,head(A,'700 32px/1','#fff')+o+nav('#17130F','#fff',F,'background: #fff; color: #17130F'))
mk='<span aria-hidden="true" style="position: absolute; left: 11px; top: 74px; width: 14px; height: 14px; background: #2F49FF; transform: rotate(45deg)"></span>'
pn=f'<div style="position: absolute; left: 0; right: 0; bottom: 0"><div aria-hidden="true" style="height: 14px; background: #FFD84A"></div><div aria-hidden="true" style="height: 14px; background: #FF6A3D"></div><div style="padding: 24px 24px 30px; background: #2F49FF; color: #fff"><p style="margin: 0 0 18px; font: 600 19px/1.4 {F}">{SAID}</p><div style="display: flex; align-items: center; gap: 14px">'+btn('Play your recording','width: 56px; height: 56px; border-radius: 50%; background: #FFD84A; color: #17130F; display: flex; align-items: center; justify-content: center',PLAY)+bars('#fff',40)+'</div></div></div>'
page('Main.dc.html','Strata style','family=Antonio:wght@700&family=Figtree:wght@600;700&family=Newsreader:opsz,wght@6..72,400',lib,reader('#F6E3BD','#231A10','#FFD071','Newsreader, serif',mk,pn,F,20))

# 2 Evening street
G='Gabarito, sans-serif'
bl=[('Time Machine',84,3,5,'#5B2368',100,[4,11]),('Walden',66,3,9,'#1D5A66',27,[2,4,6]),('Moby-Dick',72,3,14,'#3A1646',41,[3,9,15]),('Frankenstein',84,3,7,'#8A2C5B',100,[10]),('Middlemarch',84,4,15,'#28306B',8,[3])]
o='<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 0; height: 600px; background: #FF8E6E"></div><div aria-hidden="true" style="position: absolute; left: 40px; top: 150px; width: 190px; height: 190px; border-radius: 50%; background: #FFD3A1"></div>'
x=0
for n,(t,w,c,r,b,p,ms) in enumerate(bl):
    H=r*27+44; tot=c*r; lit=round(tot*p/100)
    if n==0: o+=f'<div aria-hidden="true" style="position: absolute; left: {x+14}px; top: {600-H-26}px; width: 56px; height: 52px; border-radius: 28px 28px 0 0; background: {b}"></div>'
    if n==1: o+=f'<div aria-hidden="true" style="position: absolute; left: {x}px; top: {600-H-30}px; width: 0; height: 0; border-left: 33px solid transparent; border-right: 33px solid transparent; border-bottom: 31px solid {b}"></div>'
    if n==2: o+=f'<div aria-hidden="true" style="position: absolute; left: {x+30}px; top: {600-H-34}px; width: 12px; height: 36px; background: {b}"></div>'
    if n==3: o+=f'<div aria-hidden="true" style="position: absolute; left: {x}px; top: {600-H-22}px; width: 42px; height: 24px; background: {b}"></div>'
    if n==4: o+=f'<div aria-hidden="true" style="position: absolute; left: {x+12}px; top: {600-H-16}px; width: 60px; height: 18px; background: {b}"></div>'
    ws=''
    for k in range(tot):
        row=r-1-k//c; i=row*c+k%c
        ws+=f'<span style="border-radius: 2px; background: {"#FF5470" if i in ms else "#FFE79A" if i<lit else "rgba(255,255,255,.13)"}"></span>'
    o+=f'<div style="position: absolute; left: {x}px; top: {600-H}px; width: {w}px; height: {H}px; background: {b}; color: #fff"><div aria-hidden="true" style="height: {r*27}px; padding: 10px 9px 0; box-sizing: border-box; display: grid; grid-template-columns: repeat({c}, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px 7px">{ws}</div><div style="height: 44px; display: flex; align-items: center; justify-content: center; font: 600 13px {G}">{t}</div></div>'
    x+=w
o+=f'<div style="position: absolute; left: 0; right: 0; top: 600px; bottom: 0; padding: 20px 22px; box-sizing: border-box; background: #200E2B; color: #fff"><div style="font: 700 30px/1.1 {G}">Walden</div><div style="margin-top: 6px; font: 500 16px/1.4 {G}; color: #EBD9EC">7 of 27 windows lit, 3 with your voice</div>'+btn('Keep reading',f'margin-top: 14px; width: 100%; height: 52px; border-radius: 12px; background: #FFE79A; color: #200E2B; font: 700 18px {G}')+'</div>'
lib=phone('#200E2B','#200E2B',G,o+head(G,'800 36px/1','#200E2B')+nav('#200E2B','#fff',G,'background: #5B2368; color: #fff'))
mk='<span aria-hidden="true" style="position: absolute; left: 10px; top: 72px; width: 15px; height: 20px; border-radius: 3px; background: #FF5470"></span>'
wins=''.join(f'<span style="border-radius: 3px; background: {"#FF5470" if i in (2,4,6) else "#FFE79A" if i<7 else "rgba(255,255,255,.13)"}"></span>' for i in range(27))
pn=f'<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 22px 24px 28px; background: #1D5A66; color: #fff"><div aria-hidden="true" style="height: 84px; display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px">{wins}</div><p style="margin: 18px 0; font: 500 19px/1.4 {G}">{SAID}</p>'+btn('Listen again',f'width: 100%; height: 52px; border-radius: 12px; background: #FFE79A; color: #200E2B; font: 700 18px {G}')+'</div>'
page('Street.dc.html','Evening street style','family=Gabarito:wght@500;600;700;800&family=Gentium+Book+Plus',lib,reader('#FFE4CF','#2B1420','#FFC3A0',"'Gentium Book Plus', serif",mk,pn,G,20))

# 3 Score
H="'Host Grotesk', sans-serif"
rows=[('Walden',27,[9,17,24]),('Moby-Dick',41,[8,22,38]),('Middlemarch',8,[5]),('Frankenstein',100,[51]),('The Time Machine',100,[30,74])]
o='<div style="position: absolute; left: 0; right: 0; top: 104px">'
for q,(t,p,ms) in enumerate(rows):
    cells=''; near=[round(m*.64) for m in ms]
    for k in range(64):
        on=k<p*.64; peak=k in near
        h=100 if peak else (18+HS[(k*7+q*5)%30]*.5 if on else 5)
        cells+=f'<span style="flex: 1; height: {h:.0f}%; background: {"#E0210B" if peak else "#150C2B"}; opacity: {1 if on or peak else .55}"></span>'
    o+=f'<div style="height: 98px"><div style="padding: 0 22px; display: flex; justify-content: space-between; align-items: baseline"><span style="font: 700 22px/1.2 {H}">{t}</span><span style="font: 600 15px {H}">{"Finished" if p==100 else str(p)+"%"}</span></div><div aria-hidden="true" style="height: 58px; display: flex; align-items: center; gap: 2px">{cells}</div></div>'
o+='</div>'
o+=f'<div style="position: absolute; left: 0; right: 0; bottom: 80px; height: 152px; padding: 18px 22px; box-sizing: border-box; background: #150C2B; color: #fff"><div style="font: 600 17px/1.4 {H}">{SAID}</div><div style="margin-top: 14px; display: flex; align-items: center; gap: 14px">'+btn('Play this moment','width: 48px; height: 48px; background: #E0210B; color: #fff; display: flex; align-items: center; justify-content: center',PLAY)+f'<span style="flex: 1; font: 600 15px {H}">Walden, 0:19</span>'+btn('Go to page',f'height: 48px; padding: 0 18px; background: #C9B6FF; color: #150C2B; font: 700 15px {H}')+'</div></div>'
lib=phone('#C9B6FF','#150C2B',H,head(H,'800 40px/1','#150C2B','letter-spacing: -1.5px')+o+nav('#C9B6FF','#150C2B',H,'border-radius: 0; background: #150C2B; color: #fff'))
mk='<span aria-hidden="true" style="position: absolute; left: 0; top: 72px; display: flex; flex-direction: column; gap: 4px">'+''.join(f'<span style="width: {max(5,h*.27):.0f}px; height: 3px; background: #E0210B"></span>' for h in HS[:21])+'</span>'
pn=f'<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 268px; background: #C9B6FF; color: #150C2B"><div aria-hidden="true" style="height: 96px; margin-top: 14px; display: flex; align-items: center; gap: 4px">'+''.join(f'<span style="flex: 1; height: {h}%; background: {"#E0210B" if i<13 else "#150C2B"}"></span>' for i,h in enumerate(HS+HS[4:18]))+f'</div><p style="margin: 14px 22px; font: 600 18px/1.4 {H}">{SAID}</p><div style="padding: 0 22px; display: flex; gap: 10px">'+btn('Pause',f'flex: 1; height: 50px; background: #150C2B; color: #fff; font: 700 16px {H}')+btn('Share',f'flex: 1; height: 50px; background: #E0210B; color: #fff; font: 700 16px {H}')+'</div></div>'
page('Score.dc.html','Score style','family=Host+Grotesk:wght@600;700;800&family=Source+Serif+4:opsz,wght@8..60,400',lib,reader('#F4E6D2','#150C2B','#DDCBF5',"'Source Serif 4', serif",mk,pn,H))

# 4 Garden
C='Caprasimo, serif'; N='Nunito, sans-serif'
def bloom(x,y,r,c,m='#FFD23F'):
    return ''.join(f'<circle cx="{x+r*.8*math.cos(a*math.pi/3):.1f}" cy="{y+r*.8*math.sin(a*math.pi/3):.1f}" r="{r*.55:.1f}" fill="{c}"></circle>' for a in range(6))+f'<circle cx="{x}" cy="{y}" r="{r*.5:.1f}" fill="{m}"></circle>'
pl=[('Walden',27,'#E8312A',3),('Moby-Dick',41,'#FFFFFF',3),('Time Machine',100,'#FF8A1F',2),('Frankenstein',100,'#8E3BC9',1),('Middlemarch',8,'#E8312A',0)]
sv='';lb=''
for n,(t,p,c,m) in enumerate(pl):
    x=39+78*n; top=470-(40+p*3.0); s=10 if n%2 else -10; L=470-top
    sv+=f'<path d="M{x} 480C{x+s} {470-L*.35:.0f} {x-s} {470-L*.7:.0f} {x} {top:.0f}" fill="none" stroke="#0E5A3A" stroke-width="7" stroke-linecap="round"></path>'
    k=max(1,int(L//52))
    for j in range(k):
        y=458-j*48; d=1 if j%2 else -1
        sv+=f'<path d="M{x} {y}q{d*8} -26 {d*34} -28q-2 26 {-d*34} 28z" fill="{"#17804F" if j%2 else "#0E5A3A"}"></path>'
    for j in range(m):
        y=top+30+(j+1)*(L-50)/(m+1); d=-1 if j%2 else 1
        sv+=bloom(x+d*18,round(y),9,c)
    sv+=bloom(x,round(top),26,c) if p==100 else f'<ellipse cx="{x}" cy="{top:.0f}" rx="9" ry="14" fill="#17804F"></ellipse>'
    lb+=f'<div style="flex: 1; text-align: center; font: 700 13px/1.35 {N}; letter-spacing: -.5px">{t}<br>{"Bloomed" if p==100 else str(p)+"%"}</div>'
o=f'<svg role="img" aria-label="Five books drawn as plants, taller as you read" width="390" height="480" viewBox="0 0 390 480" style="position: absolute; left: 0; top: 96px">{sv}</svg><div style="position: absolute; left: 0; right: 0; top: 566px; bottom: 0; background: #4A1D1F; color: #fff"><div style="display: flex; padding-top: 14px">{lb}</div><div style="margin: 18px 16px 0; padding: 0 8px 0 20px; height: 72px; border-radius: 36px; background: #FFD23F; color: #4A1D1F; display: flex; align-items: center; justify-content: space-between"><span style="font: 400 22px {C}">Walden</span>'+btn('Keep reading',f'height: 56px; padding: 0 24px; border-radius: 28px; background: #4A1D1F; color: #fff; font: 800 16px {N}')+'</div></div>'
lib=phone('#FFC4CF','#4A1D1F',N,head(C,'400 38px/1','#4A1D1F')+o+nav('#4A1D1F','#fff',N,'background: #FFC4CF; color: #4A1D1F'))
mk=f'<svg aria-hidden="true" width="34" height="34" style="position: absolute; left: 1px; top: 62px">{bloom(17,17,11,"#E8312A")}</svg>'
pn=f'<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 30px 24px 28px; background: #0E5A3A; color: #fff"><svg aria-hidden="true" width="110" height="110" style="position: absolute; right: 14px; top: -62px">{bloom(55,55,36,"#E8312A")}</svg><div style="font: 400 24px {C}">A new bloom</div><p style="margin: 12px 0 18px; font: 700 18px/1.4 {N}">{SAID}</p><div style="display: flex; align-items: center; gap: 14px">'+btn('Play your recording','width: 54px; height: 54px; border-radius: 50%; background: #FFD23F; color: #4A1D1F; display: flex; align-items: center; justify-content: center',PLAY)+bars('#FFC4CF',36)+'</div></div>'
page('Garden.dc.html','Garden style','family=Caprasimo&family=Nunito:wght@700;800&family=Vollkorn',lib,reader('#FBE8C8','#33191A','#FFC9C2','Vollkorn, serif',mk,pn,N))

# 5 Lines
O='Overpass, sans-serif'
ln=[('Walden',27,'#0A5CFF',[6,13,20],250,1),('Moby-Dick',41,'#E6261F',[8,20,32],150,-1),('Middlemarch',8,'#00854A',[2],290,1),('Frankenstein',100,'#FFB400',[51],110,1),('The Time Machine',100,'#8B2FC9',[30,74],230,-1)]
o=''
for n,(t,p,c,ms,b,d) in enumerate(ln):
    y0=52 if d>0 else 76; X=lambda q:24+342*q/100
    yy=lambda x:y0+d*max(0,min(24,x-b))
    def path(e):
        s=f'M24 {y0}'
        if e<=b: return s+f'H{e:.0f}'
        s+=f'H{b}'
        if e<=b+24: return s+f'L{e:.0f} {yy(e):.0f}'
        return s+f'L{b+24} {y0+d*24}H{e:.0f}'
    st=''.join(f'<circle cx="{X(m):.0f}" cy="{yy(X(m)):.0f}" r="7" fill="#fff" stroke="#101114" stroke-width="4"></circle>' for m in ms)
    e=X(p); train='' if p==100 else f'<rect x="{e-6:.0f}" y="{yy(e)-14:.0f}" width="28" height="28" rx="8" fill="#101114"></rect><path d="M{e+4:.0f} {yy(e)-6:.0f}l8 6-8 6z" fill="#fff"></path>'
    o+=f'<div style="position: absolute; left: 0; right: 0; top: {100+n*98}px; height: 98px"><div style="padding: 0 22px; display: flex; justify-content: space-between; align-items: baseline"><span style="font: 800 21px/1.2 {O}">{t}</span><span style="font: 700 15px {O}">{"Arrived" if p==100 else str(p)+"%"}</span></div><svg aria-hidden="true" width="390" height="98" style="position: absolute; left: 0; top: 0" fill="none"><path d="{path(366)}" stroke="#D5D8DE" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"></path><path d="{path(e)}" stroke="{c}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"></path>{st}{train}</svg></div>'
o+=f'<div style="position: absolute; left: 0; right: 0; bottom: 80px; height: 148px; padding: 20px 22px; box-sizing: border-box; background: #0A5CFF; color: #fff"><div style="font: 800 24px/1.2 {O}">Next: chapter 3, Reading</div><div style="margin-top: 14px; display: flex; align-items: center; justify-content: space-between"><span style="font: 700 16px {O}">4 h 10 min to go</span>'+btn('Keep reading',f'height: 52px; padding: 0 24px; border-radius: 8px; background: #fff; color: #0A4AD0; font: 800 16px {O}')+'</div></div>'
lib=phone('#fff','#101114',O,head(O,'900 36px/1','#101114')+o+nav('#fff','#101114',O,'border-radius: 8px; background: #101114; color: #fff'))
mk='<div aria-hidden="true" style="position: absolute; left: 14px; top: 0; bottom: 200px; width: 8px; background: #0A5CFF"></div><span aria-hidden="true" style="position: absolute; left: 7px; top: 72px; width: 14px; height: 14px; border: 4px solid #101114; border-radius: 50%; background: #fff"></span>'
pn=f'<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 24px 24px 28px; background: #101114; color: #fff"><p style="margin: 0 0 18px; font: 700 19px/1.4 {O}">{SAID}</p><div style="display: flex; align-items: center; gap: 14px">'+btn('Play your recording','width: 56px; height: 56px; border-radius: 8px; background: #FFB400; color: #101114; display: flex; align-items: center; justify-content: center',PLAY)+bars('#fff',36)+'</div></div>'
page('Lines.dc.html','Lines style','family=Overpass:wght@700;800;900&family=Merriweather:opsz,wght@18..144,400',lib,reader('#F7EAD0','#1B1A18','#BFD5FF','Merriweather, serif',mk,pn,O,17))

import random
def bld(x,base,w,n,c,lit,ms,col,rh,foot=0,roof=0):
    rows=math.ceil(n/c); h=rows*rh+rh*.4+foot; top=base-h; pad=w*.12; cw=(w-pad*2)/c; o=''
    if roof==1: o+=f'<path d="M{x} {top+1:.1f}h{w}l{-w/2} {-w*.4:.1f}z" fill="{col}"></path>'
    if roof==2: o+=f'<rect x="{x+w*.2:.1f}" y="{top-rh*.6:.1f}" width="{w*.6:.1f}" height="{rh:.1f}" fill="{col}"></rect>'
    if roof==3: o+=f'<circle cx="{x+w/2}" cy="{top+2:.1f}" r="{w*.32:.1f}" fill="{col}"></circle>'
    o+=f'<rect x="{x}" y="{top:.1f}" width="{w+.5}" height="{h:.1f}" fill="{col}"></rect>'
    for i in range(rows*c):
        f='#FF5470' if i in ms else '#FFE79A' if i<lit else '#ffffff'
        o+=f'<rect x="{x+pad+(i%c)*cw+cw*.12:.1f}" y="{base-foot-(i//c+1)*rh+rh*.12:.1f}" width="{cw*.76:.1f}" height="{rh*.72:.1f}" rx="{min(2,rh*.12):.1f}" fill="{f}" fill-opacity="{1 if i in ms or i<lit else .14}"></rect>'
    return o
def strip(y,h,t): return f'<div style="position: absolute; left: 0; right: 0; top: {y}px; height: {h}px; padding: 0 22px; background: #200E2B; color: #fff; display: flex; align-items: center; font: 600 16px {G}">{t}</div>'
COL=['#5B2368','#1D5A66','#3A1646','#8A2C5B','#28306B']; rnd=random.Random(7)
v='<circle cx="120" cy="190" r="80" fill="#FFD3A1"></circle>'; x=0
for i,(w,c,n,p,ms) in enumerate([(84,3,15,60,[4]),(66,3,27,27,[2,4,6]),(72,3,42,41,[3,9,15]),(84,4,60,8,[3]),(84,3,21,33,[5])]):
    v+=bld(x,412,w,n,c,round(n*p/100),ms,COL[i],19,28,[3,1,0,2,1][i]); x+=w
v+='<rect y="446" width="390" height="156" fill="#FFA987"></rect>'
for i,n in enumerate([15,33,24,45,18,30]): v+=bld(i*65,602,65,n,3,n,rnd.sample(range(n),2),COL[(i+3)%5],9,0,i%4)
v+='<rect y="636" width="390" height="128" fill="#FFC3A6"></rect>'
for i,h in enumerate([70,96,54,84]): v+=f'<rect x="{18+i*92}" y="{764-h}" width="76" height="{h}" fill="none" stroke="#200E2B" stroke-width="2" stroke-dasharray="6 5"></rect>'
names=''.join(f'<span style="width: {w}px; text-align: center">{t}</span>' for t,w in [('Dracula',84),('Walden',66),('Moby-Dick',72),('Middlemarch',84),('Persuasion',84)])
a=phone('#FF8E6E','#200E2B',G,f'<svg role="img" aria-label="Three streets: books being read, finished books, and empty plots for books you want to read" width="390" height="844" style="position: absolute; left: 0; top: 0">{v}</svg>'+head(G,'800 36px/1','#200E2B')+f'<div style="position: absolute; left: 0; top: 388px; display: flex; color: #fff; font: 600 13px {G}">{names}</div>'+strip(412,34,'Reading now, 5')+strip(602,34,'Finished, 6')+f'<div style="position: absolute; left: 0; right: 0; top: 0">'+''+'</div>'+nav('#200E2B','#fff',G,'background: #5B2368; color: #fff')+f'<div style="position: absolute; left: 22px; top: 644px; font: 600 16px {G}">Want to read, 4</div>')
v='';lab=''
for q,(yr,k,sky) in enumerate([('2026',12,'#FF8E6E'),('2025',14,'#FFA987'),('2024',11,'#FFC3A6'),('2023',13,'#FFD9C4')]):
    base=280+q*161; v+=f'<rect y="{base-130}" width="390" height="131" fill="{sky}"></rect>'; w=390/k
    for i in range(k):
        n=rnd.choice([12,15,18,21,24,30,36,45,54]); v+=bld(round(i*w,1),base,round(w,1),n,3,n,rnd.sample(range(n),rnd.choice([0,1,1,2,3])),COL[(i*2+q)%5],6,0,rnd.choice([0,0,1,2]))
    lab+=strip(base,31,f'{yr}, {k} books')
srch=f'<label style="position: absolute; left: 22px; right: 22px; top: 92px; height: 48px; display: block"><input aria-label="Search your books" placeholder="Search 50 finished books" style="box-sizing: border-box; width: 100%; height: 48px; padding: 0 18px; border: 0; border-radius: 12px; background: #fff; color: #200E2B; font: 500 16px {G}"></label>'
b2=phone('#FF8E6E','#200E2B',G,f'<svg role="img" aria-label="Fifty finished books as four small skylines, one for each year" width="390" height="844" style="position: absolute; left: 0; top: 0">{v}</svg>'+head(G,'800 36px/1','#200E2B').replace('>Library<','>Finished<')+srch+lab+nav('#200E2B','#fff',G,'background: #5B2368; color: #fff'))
page('City.dc.html','Evening street with more books','family=Gabarito:wght@500;600;700;800',a,b2)
T=[('Main','Strata'),('Street','Evening street'),('Score','Score'),('Garden','Garden'),('Lines','Lines'),('City','Evening street with 15 and 50 books')]
b={f+'.dc.html':{'x':(i%3)*880,'y':(i//3)*964,'w':800,'h':844,'title':t} for i,(f,t) in enumerate(T)}
json.dump({'v':3,'createdOnFiles':{'v':1,'at':'2026-12-23T09:00:00Z'},'title':'Minimal reader prototypes','launch':{'view':'canvas'},'pages':[],'boards':b,'order':list(b),'notes':{'t1':{'x':0,'y':-240,'text':'Five styles: library and reading page','kind':'title1','maxW':2560}},'designSystems':[]},open(R+'canvas.json','w'))
