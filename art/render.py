import sys,os,time,random; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(4)
def lamp():
    P=palette()
    lathe(0,0,0,[(.0,.93),(.44,.93),(.5,.86),(.52,.8),(.62,.52),(.86,.22),(1.24,.0)],P['teal'],solid=.05)
    torus(0,0,.0,1.24,.05,P['brass']); torus(0,0,.86,.5,.05,P['brass'])
    lathe(0,0,.93,[(0,.34),(.1,.34),(.13,.28),(.13,.22),(.17,.2),(.17,.05),(.2,0)],P['brass']); cyl(0,0,4,.035,6,P['ink'])
    studio((0,0,.4)); light('AREA',(-3,-6,1.5),(0,0,.4),260,3,'fff2d8'); camera(0,.55,300,190,2); shot('lamp')
def eyeball():
    ball(0,0,0,.54,mat('w','fff3d9',.12,coat=1,sss=.3,emit=.35)); studio((0,0,0),.7); camera(0,0,120,120,2); shot('eyeball')
def iris():
    m=mat('i','ff7a1f',.25,coat=1); nt=m.node_tree
    tc=nt.nodes.new('ShaderNodeTexCoord'); g=nt.nodes.new('ShaderNodeTexGradient'); g.gradient_type='SPHERICAL'
    mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3.3,0,3.3); r=nt.nodes.new('ShaderNodeValToRGB')
    e=r.color_ramp.elements; e[0].position=0; e[0].color=hexc('5e1020'); e[1].position=.5; e[1].color=hexc('120a12')
    for p,c in ((.12,'b8321f'),(.3,'ff9a2e'),(.44,'ffd15a'),(.47,'2a0f12')): x=e.new(p); x.color=hexc(c)
    L=nt.links; L.new(tc.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],g.inputs[0]); L.new(g.outputs[0],r.inputs[0]); L.new(r.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    ball(0,0,0,.28,m,(1,.35,1)); studio((0,0,0),.8); camera(0,0,64,64,3); shot('iris')
def lid(i,n=6):
    import bmesh
    m=mat('lid','f08a3c',.4,coat=.5,sss=.2); a=1.22*(1-i/(n-1))
    h=ball(0,0,0,.545,mat('h','000000')); h.is_holdout=True
    for s in (1,-1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=.565); o=bpy.context.object
        bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(0,0,-s),clear_outer=True); bm.to_mesh(o.data); bm.free()
        fin(o,m); q=o.modifiers.new('so','SOLIDIFY'); q.thickness=.05; q.offset=1; o.rotation_euler=(-s*a*(1 if s>0 else .85)+.14,0,0)
    studio((0,0,0),.8); camera(0,0,130,130,2); shot(f'lid{i}')
def marble(i,n=36):
    m=mat('m','e0301f',.06,coat=1,sss=.12); nt=m.node_tree
    tc=nt.nodes.new('ShaderNodeTexCoord'); w=nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=1.25; w.inputs['Distortion'].default_value=5.5; w.inputs['Detail'].default_value=1.5; w.inputs['Detail Scale'].default_value=1.1; w.bands_direction='DIAGONAL'
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=hexc('a80f22'); e[1].position=1; e[1].color=hexc('fff0d0')
    for p,c in ((.45,'e52a1c'),(.7,'ff6a1f'),(.84,'ffc14a')): x=e.new(p); x.color=hexc(c)
    L=nt.links; L.new(tc.outputs['Object'],w.inputs[0]); L.new(w.outputs[0],r.inputs[0]); L.new(r.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    o=ball(0,0,0,.37,m); o.rotation_euler=(0,2*math.pi*i/n,0); studio((0,0,0),.62); light('AREA',(-1.6,-4,3),(0,0,0),90,1.1,'ffffff'); camera(0,0,80,80,2); shot(f'marble{i:02d}')
def plank():
    P=palette(); box(0,.1,-.15,9.28,.9,.3,P['wood'],.09)
    for s in (1,-1): cyl(s*4.45,-.37,-.15,.085,.05,P['brass'],(math.pi/2,0,0),.02)
    studio((0,0,0),1); light('AREA',(-4,-3,5),(-3,0,0),300,2,'ffdca6'); light('AREA',(4,-3,5),(3,0,0),300,2,'ffdca6'); camera(0,-.08,960,80,1.5); shot('plank')
def leg():
    P=palette(); lathe(0,0,-1.32,[(0,1.32),(.16,1.32),(.16,1.16),(.1,1.1),(.14,1.0),(.17,.86),(.12,.6),(.085,.42),(.12,.36),(.12,.3),(.08,.26),(.07,.12)],P['wood']); lathe(0,0,-1.32,[(.075,.14),(.11,.12),(.11,.02),(.08,0),(0,0)],P['brass'])
    studio((0,0,-.6),.8); camera(0,-.66,60,140,2); shot('leg')
def post():
    P=palette(); lathe(0,0,0,[(0,0),(.1,0),(.1,.06),(.06,.1),(.05,.2),(.05,1.2),(.07,1.24),(.05,1.28),(0,1.28)],P['brass']); ball(0,0,1.36,.095,P['brass'])
    studio((0,0,.7)); camera(0,.7,30,160,3); shot('post')
def pane(c='22e0a4',name='pane'):
    m=mat('g',c,.12,coat=1,emit=.55); box(0,0,.62,1.14,.08,1.2,m,.04);  studio((0,0,.7),1.1); light('AREA',(-1.4,-3,2.6),(0,0,.8),70,.7,'ffffff'); camera(0,.62,120,130,2); shot(name)
def house(w,name):
    P=palette(); body=mat('hb','7a48b8',.5,coat=.25,bump=.25,bscale=9); stone=mat('hs','b48ae0',.5,coat=.2,bump=.3,bscale=7); d=1.3
    box(0,.2,.67,w-.1,d,1.34,body,.05)
    for s in (1,-1): box(s*(w/2-.1),.2,.68,.24,d+.16,1.4,stone,.07); box(s*(w/2-.1),-.5,.13,.34,.2,.26,stone,.06)
    box(0,-.5,.1,w-.3,.14,.2,stone,.05)
    n=3 if w>3.5 else 2 if w>2.5 else 1; dark=mat('hd','3b1f66',.4)
    for i in range(n):
        x=(i-(n-1)/2)*(w-1)/n; pts=[(-.17,0),(.17,0),(.17,.3)]+[(.17*math.cos(t*math.pi/10),.3+.17*math.sin(t*math.pi/10)) for t in range(1,10)]+[(-.17,.3)]
        poly(pts,-.49,.08,P['cream'],.04,z=.52,x=x); poly([(a*.72,b*.8+.04) for a,b in pts],-.55,.04,P['glow'],.01,z=.52,x=x)
        box(x,-.6,.7,.035,.04,.44,P['cream'],.01); box(x,-.62,.46,.46,.16,.06,P['cream'],.02)
        for k in range(5): ball(x-.16+k*.08,-.64,.53+random.random()*.03,.055,mat('fl',random.choice(['ff6f91','ffd23f','ff8f3f']),.5,sss=.2))
    rows=4; slope=math.radians(38); L=1.12; c=['ef5a3a','e04a34','f56b45','d8432f']; ms=[mat('t'+k,k,.35,coat=.5) for k in c]
    z0,y0=1.34,-.62
    box(0,y0+.5*L*math.cos(slope),z0+.5*L*math.sin(slope)-.05,w+.3,L,.06,dark,.01,(slope,0,0))
    for r in range(rows):
        q=int((w+.44)/.3); 
        for i in range(q+(r%2)):
            x=(i-(q-1+(r%2))/2)*.3; t=(r+.5)/rows*L
            box(x,y0+t*math.cos(slope),z0+t*math.sin(slope)+.03,.285,.36,.07,random.choice(ms),.03,(slope-.1,0,0),3)
    cyl(0,y0+L*math.cos(slope)+.02,z0+L*math.sin(slope)+.02,.09,w+.4,ms[1],(0,math.pi/2,0),.03)
    box(0,-.66,1.31,w+.42,.1,.1,P['cream'],.03)
    cx=-w/2+.75; box(cx,.45,2.1,.34,.34,.62,stone,.05); box(cx,.45,2.43,.44,.44,.1,P['cream'],.03)
    studio((0,0,1),1.25); light('AREA',(-3,-6,3),(0,0,1),260,3,'fff0d6'); camera(0,1.18,int(w*100+80),270,1.6); shot(name)
def ribbon():
    m=mat('r','17b98d',.55,coat=.2,sheen=.4); slope=math.radians(38); box(0,-.62+.56*math.cos(slope),1.34+.56*math.sin(slope)+.1,1,1.2,.05,m,.02,(slope,0,0)); box(0,-.74,1.2,1,.05,.36,m,.02)
    l=mat('l','fff6dc',.5,emit=.6); box(0,-.62+.56*math.cos(slope)-.02,1.34+.56*math.sin(slope)+.135,.06,1.2,.03,l,.01,(slope,0,0)); box(0,-.77,1.2,.06,.03,.36,l,.01)
    studio((0,0,1.4),1.1); camera(0,1.62,104,150,2); shot('ribbon')
def flag():
    P=palette(); lathe(0,0,0,[(0,0),(.04,0),(.035,1.0),(0,1.0)],P['brass']); ball(0,0,1.03,.07,P['brass'])
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=40,y_subdivisions=20,size=1); o=bpy.context.object
    for v in o.data.vertices:
        u,k=v.co.x+.5,v.co.y; x=u*.62; notch=.16*max(0,1-abs(k)*2) if u>.6 else 0
        v.co=(.03+x-notch*(u-.6)/.4,.07*math.sin(u*7)*u,.78+k*.38-.04*math.sin(u*4))
    fin(o,mat('f','19c795',.5,sheen=.5,sss=.1)); k=o.modifiers.new('s','SOLIDIFY'); k.thickness=.03
    studio((0,0,.7),.9); camera(.28,.55,90,125,2); shot('flag')
def pad(c,name,slow=False):
    P=palette(); box(0,-.36,-.14,1.4,.16,.4,P[c],.08); g=mat('c','fff3d6',.4,emit=.5)
    for i in (-1,0,1):
        x=i*.4
        poly([(-.13,-.1),(-.02,0),(-.13,.1),(-.02,.1),(.1,0),(-.02,-.1)] if not slow else [(-.05,-.1),(.05,-.1),(.05,.1),(-.05,.1)],-.45,.03,g,.015,z=-.14,x=x)
    studio((0,0,0),1); light('AREA',(-1,-5,2),(0,0,0),60,2,'ffffff'); camera(0,-.2,160,64,2); shot(name)
def bumper():
    P=palette(); box(.2,0,.4,.2,.5,.86,P['wood'],.06); cyl(.02,0,.42,.3,.2,P['red'],(0,math.pi/2,0),.09); torus(.1,0,.42,.3,.045,P['brass'],(0,math.pi/2,0)); cyl(-.09,0,.42,.13,.04,P['cream'],(0,math.pi/2,0),.02)
    studio((0,0,.4)); light('AREA',(-3,-4,2),(0,0,.4),90,2,'fff0d6'); camera(.05,.4,90,110,2); shot('bumper')
def arena():
    P=palette(); felt=mat('felt','12806f',.95,sheen=.9,bump=.35,bscale=60); w,h=7.0,3.6
    box(0,.25,0,w-.1,.1,h-.1,felt,.01)
    for s in (1,-1): box(0,.02,s*(h/2-.14),w-.4,.5,.28,P['wood'],.09); box(s*(w/2-.14),.0,0,.28,.52,h,P['wood'],.09)
    for sx in (1,-1):
        for sz in (1,-1): cyl(sx*(w/2-.14),-.28,sz*(h/2-.14),.1,.07,P['brass'],(math.pi/2,0,0),.03); box(sx*(w/2-.14),-.325,sz*(h/2-.14),.13,.02,.025,P['ink'],.005,(0,.6*sx,0))
    studio((0,0,0),1.5); light('AREA',(-3,-7,4),(0,0,0),500,4,'ffe6c4'); camera(0,0,740,400,1.4); shot('arena')
FUR=dict(rough=.75,sheen=.8,sss=.1,bump=.22,bscale=26)
def cat():
    P=palette(); f=mat('fur','54407a',**FUR); belly=mat('belly','8468ae',**FUR); pink=mat('pink','ff8f8f',.5,sss=.3)
    parts=[ball(0,0,.5,.52,f,(1,.85,1.02)),ball(0,-.02,.78,.36,f,(1,.9,1)),ball(0,-.06,1.18,.5,f,(1.06,.88,.86))]
    for s in (1,-1):
        parts+=[ball(s*.24,-.42,.1,.16,f,(1,1.35,.72)),ball(s*.4,-.02,.2,.27,f,(.9,1.2,.8)),ball(s*.2,-.3,.42,.13,f,(.9,.9,2.2)),cyl(s*.34,-.02,1.62,.2,.5,f,(0,s*.28,0),.02,.03),ball(s*.1,-.46,1.06,.105,f,(1.1,.8,.8))]
    merge(parts,.03,8,f); ball(0,-.36,.52,.24,belly,(1,.42,1.35))
    for s in (1,-1): cyl(s*.335,-.115,1.6,.125,.36,pink,(.1,s*.28,0),.01,.02); ball(s*.19,-.4,1.2,.135,mat('sock','1c1228',.6),(1,.5,.95))
    ball(0,-.55,1.12,.045,pink,(1.3,.8,.9)); tube([(0,-.565,1.09),(0,-.57,1.05),(-.07,-.55,1.02)],.011,P['ink']); tube([(0,-.57,1.05),(.07,-.55,1.02)],.011,P['ink'])
    for s in (1,-1):
        for k in (0,1): tube([(s*.18,-.52,1.07-k*.05),(s*.42,-.56,1.09-k*.08),(s*.62,-.5,1.05-k*.12)],.007,P['cream'])
    torus(0,-.04,.86,.36,.05,P['red'],(.12,0,0),(1,.95,1)); ball(0,-.44,.76,.085,P['brass'])
    catcher(0); studio((0,0,.8),1.15); light('AREA',(-3,-5,2.5),(0,0,.8),130,2,'ffe9cf'); camera(0,.86,210,240,2); shot('cat')
def tail():
    f=mat('fur','54407a',**FUR); tube([(0,.1,.12,1),(-.35,.05,.1,1),(-.62,0,.3,1),(-.6,0,.62,1),(-.76,0,.9,.9),(-.95,0,.92,.6)],.115,f); ball(-.95,0,.92,.069,f); studio((-.4,0,.5),1.1); camera(-.45,.5,150,130,2); shot('tail')
def cateye():
    ball(0,0,0,.145,mat('e','d9f23a',.08,coat=1,emit=1.6),(1,.6,.96)); studio((0,0,0),.5); camera(0,0,36,36,4); shot('cateye')
def toys():
    P=palette()
    def block(x,y,z,m,rot,sym):
        o=box(x,y,z,.6,.6,.6,m,.075,(0,0,rot)); f=Vector((math.sin(rot),-math.cos(rot),0))*.3
        c=P['cream']; q=[]
        if sym=='star': pts=[((.19 if k%2==0 else .085)*math.sin(k*math.pi/5),(.19 if k%2==0 else .085)*math.cos(k*math.pi/5)) for k in range(10)]; s=poly(pts,0,.03,c,.015)
        elif sym=='tri': s=poly([(-.18,-.14),(.18,-.14),(0,.19)],0,.03,c,.02)
        else: s=poly([(.16*math.cos(t*math.pi/16),.16*math.sin(t*math.pi/16)) for t in range(32)],0,.03,c,.02)
        s.location=(x+f.x,y+f.y,z); s.rotation_euler=(math.pi/2,0,rot)
    block(-.5,0,.3,P['yellow'],-.12,'star'); block(.16,.05,.3,P['teal'],.1,'dot'); block(-.2,.02,.9,P['red'],.2,'tri')
    t=[lathe(0,0,0,[(0,0),(.06,.05),(.34,.3),(.36,.38)],P['red']),lathe(0,0,0,[(.36,.38),(.33,.46),(.1,.52)],P['yellow']),lathe(0,0,0,[(.1,.52),(.05,.55),(.045,.82),(.06,.86),(0,.88)],P['brass'])]
    for o in t: o.location=(.78,-.25,.03); o.rotation_euler=(0,.42,0)
    catcher(0); studio((0,0,.5),1.1); light('AREA',(-3,-6,2.5),(0,0,.5),150,2,'fff0d6'); camera(.2,.55,270,170,2); shot('toys')
def sky():
    m=bpy.data.materials.new('sky'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); g=nt.nodes.new('ShaderNodeValToRGB'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); tc=nt.nodes.new('ShaderNodeTexCoord')
    g.color_ramp.elements[0].color=hexc('5f7fd8'); g.color_ramp.elements[1].color=hexc('101a55'); L=nt.links; L.new(tc.outputs['Generated'],s.inputs[0]); L.new(s.outputs[2],g.inputs[0]); L.new(g.outputs[0],e.inputs[0]); L.new(e.outputs[0],o.inputs[0]); e.inputs[1].default_value=.75; return m
def window(night):
    P=palette(); w,h=1.5,2.0
    box(0,.3,0,w,.02,h,sky(),0); ball(.24,.22,.4,.25,mat('moon','fff0c0',.9,emit=1.5,bump=.6,bscale=8),(1,.2,1))
    for k in range(16): ball(random.uniform(-.68,.68),.27,random.uniform(-.2,.93),random.choice([.012,.018,.024]),mat('st','ffffff',.5,emit=4))
    sil=mat('sil','1a2050',1); lit=mat('wl','ffce5a',.5,emit=5)
    for x,z,a,b in ((-.55,-.75,.5,.6),(-.1,-.85,.46,.42),(.4,-.72,.6,.62)): box(x,.2,z,a,.06,b,sil,.01); poly([(-a/2-.05,0),(a/2+.05,0),(0,.24)],.2,.05,sil,.01,z=z+b/2,x=x); box(x-.08,.15,z+.08,.08,.02,.11,lit,.005)
    fr=P['wood'] if not night else mat('fd','0b0a14',1)
    for s in (1,-1): box(s*(w/2+.06),0,0,.17,.36,h+.3,fr,.045); box(0,.015,s*(h/2+.06),w+.02,.36,.16,fr,.03)
    box(0,.04,0,.08,.2,h,fr,.025); box(0,.05,.08,w,.2,.08,fr,.025); box(0,-.16,-h/2-.2,w+.6,.62,.13,fr,.045)
    if not night:
        for i,c in enumerate(('d9553f','e9a13c')): lathe(.42+i*.0,-.22,-h/2-.13,[(0,0),(.12,0),(.16,.24),(.18,.25),(.18,.3),(.14,.3)],mat('pot','d9633f',.6)) if i==0 else None
        leaf=mat('leaf','3fa35c',.5,coat=.3,sss=.2)
        for k in range(9): a=k*.7; ball(.42+.13*math.cos(a),-.22+.1*math.sin(a),-h/2+.27+.05*(k%3),.1,leaf,(.55,.35,1.35),(.5*math.sin(a),.6*math.cos(a),0))
        catcher(y=.36); studio((0,0,0),1.2); light('AREA',(-3,-6,3),(0,0,0),180,3,'ffe6c4')
    else: bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.03
    camera(0,-.05,260,300,1.7); shot('window_night' if night else 'window')
def owl():
    P=palette(); g=mat('gold','e8a62c',.25,1); w,h=1.12,1.4
    for s in (1,-1): box(s*(w/2+.05),0,0,.17,.16,h+.27,g,.055); box(0,.015,s*(h/2+.05),w+.02,.16,.16,g,.045)
    box(0,.05,0,w,.04,h,mat('bg','1f7c80',.8,bump=.3),0); br=mat('br','9a5230',.8,sheen=.4,bump=.3); be=mat('be','f3c48b',.8,bump=.3)
    ball(0,.02,-.2,.44,br,(.95,.3,1.15)); ball(0,-.1,-.3,.28,be,(1,.2,1.2))
    for r in range(3):
        for c in range(3-r%2): ball((c-(2-r%2)/2)*.17,-.16,-.46+r*.15,.07,br,(1,.25,.6))
    for s in (1,-1): ball(s*.19,-.1,.22,.21,be,(1,.25,1)); ball(s*.19,-.15,.22,.14,P['yellow'],(1,.3,1)); ball(s*.19,-.19,.22,.075,P['ink'],(1,.3,1)); ball(s*.19+.03,-.22,.255,.022,mat('hl','ffffff',.3,emit=2)); cyl(s*.33,.0,.46,.1,.28,br,(0,s*.5,0),.02,.01); ball(s*.42,-.03,-.22,.2,br,(.45,.3,1.5),(0,-s*.12,0))
    cyl(0,-.2,.08,.055,.15,mat('beak','ff8a2b',.4,coat=.5),(math.pi+.2,0,0),.01,.005)
    catcher(y=.09); studio((0,0,0),1.1); light('AREA',(-2,-6,2),(0,0,0),150,3,'ffe6c4'); camera(0,-.04,190,220,1.8); shot('owl')
def button(c,name):
    P=palette(); box(0,0,0,3.8,.42,1.08,P[c],.205,seg=10); studio((0,0,0),1); light('AREA',(-1,-5,2.4),(0,0,0),110,2.4,'ffffff'); camera(0,-.03,400,140,1.5); shot(name)
def star():
    P=palette(); poly([((.34 if k%2==0 else .16)*math.sin(k*math.pi/5),(.34 if k%2==0 else .16)*math.cos(k*math.pi/5)) for k in range(10)],0,.08,mat('gs','ffc02e',.2,.75,coat=.6,emit=.12),.06); studio((0,0,0),1.2); light('AREA',(-1,-4,2),(0,0,0),50,1.5,'ffffff'); camera(0,0,90,90,1.4,pitch=0); shot('star')
def room():
    s=bpy.context.scene; s.render.film_transparent=False
    P=palette(); W=24
    # wallpaper: painted plaster with raised stripes and small embossed diamonds
    wall=mat('wall','ffb52e',.85,bump=.14,bscale=30); stripe=mat('stripe','ffc850',.8,bump=.14,bscale=30); dia=mat('dia','f08a26',.6)
    box(0,.3,8,W+4,.4,18,wall,0)
    for i in range(-13,14):
        box(i*.92,.1,8,.38,.03,18,stripe,.012)
        for k in range(12): poly([(0,-.1),(.075,0),(0,.1),(-.075,0)],.1,.02,dia,.008,z=1.9+k*1.05+(i%2)*.52,x=i*.92+.46)
    pan=mat('pan','d9772f',.45,coat=.3,wood=('a8521f',(8,8,1.2))); pan2=mat('pan2','ea8c3f',.45,coat=.3,wood=('b9602a',(8,8,1.2)))
    box(0,.06,.62,W+4,.16,1.24,pan,.01)
    for i in range(-7,8): box(i*1.84,-.03,.68,1.56,.08,.74,pan2,.05); box(i*1.84,-.05,.68,1.3,.08,.5,pan,.04)
    box(0,-.05,1.26,W+4,.3,.14,P['wood'],.05); box(0,-.05,.1,W+4,.26,.22,P['wood2'],.05)
    fl=[mat('fl'+c,c,.42,coat=.35,wood=(d,(6,.5,6))) for c,d in (('9a5230','6a321f'),('a85c36','743822'),('8d4a2c','5e2b1b'))]
    for i in range(-17,18):
        for j in range(-1,7): box(i*.78,-2.2-j*4.2+(i%3)*1.7,-.1,.765,4.17,.2,random.choice(fl),.018,seg=2)
    rug=[('14786f',3.7),('ffcf7a',3.45),('1b9a8c',3.3),('ff7f55',2.35),('ffcf7a',2.15),('14786f',2.0)]
    for k,(c,r) in enumerate(rug): cyl(0,-3.95,.03+k*.006,r,.05,mat('rug'+str(k),c,.95,sheen=.8,bump=.5,bscale=45),(0,0,0),.02,v=128)
    s.world.node_tree.nodes['Background'].inputs[1].default_value=.3
    light('SPOT',(0,-3.4,9.2),(0,-1.6,0),4200,96,'ffd9a0'); light('AREA',(0,-9,9),(0,0,3),900,8,'ffb27a'); light('AREA',(-9,-7,8),(0,0,2),500,4,'7f9dff'); light('AREA',(0,-5,12),(0,0,8),500,6,'ffc98a')
    H=1760; camera(0,(1310-H/2)/100/math.cos(PITCH),2304,H,.8,y=0); shot('room')

def disc(P,c='cream'):
    cyl(0,0,0,.42,.2,P['brass'],(math.pi/2,0,0),.07); cyl(0,-.06,0,.36,.2,P[c],(math.pi/2,0,0),.06)
def icon(kind):
    P=palette(); disc(P,'red' if kind=='close' else 'cream'); d=P['teal']; y=-.2
    if kind in('sound','mute'):
        x=-.08 if kind=='sound' else -.105
        poly([(-.13,-.07),(-.04,-.07),(.08,-.17),(.08,.17),(-.04,.07),(-.13,.07)],y,.06,d,.025,x=x)
        if kind=='sound':
            for r in (.1,.19): tube([(.03+r*math.cos(a),y-.02,r*1.05*math.sin(a)) for a in (-.85,-.42,0,.42,.85)],.024,P['red'])
        else:
            for a in (1,-1): box(.165,y-.02,0,.25,.06,.065,P['red'],.02,(0,a*math.pi/4,0))
    if kind=='map':
        for i in range(3):
            for j in range(3): box((i-1)*.15,y,(j-1)*.15,.11,.08,.11,[d,P['red'],P['yellow']][(i+j)%3],.025)
    if kind=='next': poly([(-.115,-.19),(.16,0),(-.115,.19)],y,.06,d,.04)
    if kind=='close':
        for a in (1,-1): box(0,y,0,.42,.1,.1,P['cream'],.04,(0,a*math.pi/4,0))
    studio((0,0,0),.9); light('AREA',(-1,-4,2.4),(0,0,0),50,1.4,'ffffff'); camera(0,0,96,96,2,pitch=0); shot('icon_'+kind)
def tile(kind):
    P=palette(); c={'open':P['yellow'],'done':P['green'],'locked':mat('lk','5d4a78',.5,coat=.3)}[kind]
    box(0,0,0,.82,.3,.82,c,.13,seg=8)
    if kind=='locked': box(0,-.2,-.06,.3,.1,.24,P['brass'],.05); tube([(-.09,-.2,.05),(-.09,-.2,.15),(0,-.2,.24),(.09,-.2,.15),(.09,-.2,.05)],.03,mat('st','cfd6e6',.25,1)); cyl(0,-.26,-.05,.035,.03,P['ink'],(math.pi/2,0,0),.005)
    studio((0,0,0),.9); light('AREA',(-1,-4,2.4),(0,0,0),46,1.4,'ffffff'); camera(0,0,96,96,1.5,pitch=0); shot('tile_'+kind)
def pip(kind):
    P=palette()
    if kind=='empty': torus(0,0,0,.12,.035,P['brass'],(math.pi/2,0,0)); cyl(0,.03,0,.12,.03,P['ink'],(math.pi/2,0,0),.005)
    if kind=='good': ball(0,0,0,.15,P['green'])
    if kind=='miss':
        for a in (1,-1): box(0,0,0,.36,.1,.09,P['red'],.035,(0,a*math.pi/4,0))
    studio((0,0,0),.9); light('AREA',(-1,-4,2),(0,0,0),40,1.2,'ffffff'); camera(0,0,44,44,3,pitch=0); shot('pip_'+kind)
def sign():
    P=palette(); box(0,0,0,2.3,.24,.66,P['brass'],.12,seg=8); box(0,-.05,0,2.16,.22,.52,P['wood2'],.09,seg=8)
    for s in (1,-1): cyl(s*.97,-.18,0,.045,.04,P['brass'],(math.pi/2,0,0),.012)
    studio((0,0,0),1); light('AREA',(-1,-5,2),(0,0,0),70,2.4,'ffffff'); camera(0,0,250,84,2,pitch=0); shot('sign')
def cup():
    P=palette(); m=mat('cu','ff5f45',.3,coat=.8,sss=.1); lathe(0,0,0,[(.0,1.12),(.36,1.12),(.42,1.06),(.62,.1),(.68,.06),(.68,0),(.6,0)],m,solid=.03); torus(0,0,.05,.66,.05,P['cream']); torus(0,0,.62,.535,.03,P['cream']); torus(0,0,1.08,.38,.045,P['brass'])
    studio((0,0,.5),1.05); light('AREA',(-2,-5,2.4),(0,0,.5),120,2,'fff0d6'); camera(0,.52,170,170,2); shot('cup')
def portal(c,name):
    # A little painted toy door, a cousin of the house: wooden arch, cream trim, a brass star, night inside.
    P=palette(); m=mat('pd',c,.42,coat=.45,bump=.12,bscale=9)
    arch=lambda w,h,n=20:[(-w,0),(w,0),(w,h)]+[(w*math.cos(t*math.pi/n),h+w*math.sin(t*math.pi/n)) for t in range(1,n)]+[(-w,h)]
    poly(arch(.37,.46),.05,.34,m,.04); poly(arch(.275,.46),-.13,.06,P['cream'],.03); poly(arch(.235,.46),-.175,.05,mat('ni','1a1546',.9),.005)
    box(0,-.06,-.0,.86,.5,.07,P['wood'],.03)
    poly([((.085 if q%2==0 else .04)*math.sin(q*math.pi/5),(.085 if q%2==0 else .04)*math.cos(q*math.pi/5)) for q in range(10)],-.2,.03,P['brass'],.012,z=.815)
    studio((0,0,.4),1.05); light('AREA',(-1.5,-5,2),(0,0,.4),80,2,'fff0d6'); camera(0,.42,110,120,2); shot(name)

S=dict(cup=cup,portalA=lambda:portal('8a57c9','portal_in'),portalB=lambda:portal('ef8a35','portal_out'),sign=sign,lamp=lamp,eyeball=eyeball,iris=iris,plank=plank,leg=leg,post=post,pane=pane,paneR=lambda:pane('ff4a3a','pane_red'),houseS=lambda:house(2.95,'houseS'),houseXS=lambda:house(2.0,'houseXS'),houseL=lambda:house(4.3,'houseL'),ribbon=ribbon,flag=flag,boost=lambda:pad('red','boost'),slow=lambda:pad('purple','slow',True),bumper=bumper,arena=arena,cat=cat,tail=tail,cateye=cateye,toys=toys,window=lambda:window(0),night=lambda:window(1),owl=owl,btnR=lambda:button('red','btn_red'),btnC=lambda:button('cream','btn_cream'),star=star)
for i in range(6): S[f'lid{i}']=lambda i=i:lid(i)
for i in range(36): S[f'marble{i:02d}']=lambda i=i:marble(i)
for k in ('sound','mute','map','close','next'): S['icon_'+k]=lambda k=k:icon(k)
for k in ('open','done','locked'): S['tile_'+k]=lambda k=k:tile(k)
for k in ('empty','good','miss'): S['pip_'+k]=lambda k=k:pip(k)
S['room']=room
for k in (sys.argv[1:] or S):
    t=time.time(); reset(48 if k!='room' else 40); random.seed(4)
    try: S[k](); print('OK',k,round(time.time()-t,1),flush=True)
    except Exception as e:
        import traceback; traceback.print_exc(); print('FAIL',k,e,flush=True)
