from pathlib import Path
import bpy, sys, math, numpy as np, os, time
from math import sin,cos,pi,exp
from mathutils import Vector
P=Path(__file__).resolve().parent
stage=sys.argv[sys.argv.index('--')+1]
out=P/stage
out.mkdir(exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='NQS     /     Iris • Điểm tụ'
R=sc.render
R.engine='CYCLES'
c=sc.cycles
cp=bpy.context.preferences.addons['cycles'].preferences
cp.compute_device_type='OPTIX'
cp.refresh_devices()
for dev in cp.devices: dev.use=(dev.type=='OPTIX' and '4060' in dev.name)
assert any(dev.use for dev in cp.devices)
c.device='GPU'
c.max_bounces=5
c.glossy_bounces=3
c.diffuse_bounces=1
c.transparent_max_bounces=24
c.transmission_bounces=4
c.caustics_reflective=False
c.caustics_refractive=False
c.sample_clamp_indirect=1.5
c.use_denoising=True
c.denoiser='OPENIMAGEDENOISE'
c.denoising_use_gpu=True
c.denoising_prefilter='ACCURATE'
bpy.context.view_layer.cycles.use_denoising=True
c.use_animated_seed=False
c.use_adaptive_sampling=False
R.resolution_x,R.resolution_y=1024,576
R.resolution_percentage=100
R.fps=24
R.filter_size=1.36
R.image_settings.compression=25
R.use_persistent_data=True
R.image_settings.file_format='PNG'
R.image_settings.color_mode='RGB'
R.film_transparent=False
sc.frame_end=96
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
def group(name):
    global coll
    coll=bpy.data.collections.new(name)
    sc.collection.children.link(coll)
def obj(name,data):
    ob=bpy.data.objects.new(name,data)
    coll.objects.link(ob)
    return ob
def geom(name,v,f,m,uv=None,smooth=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata(v,[],f)
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth',[True]*len(f))
    if uv is not None:
        layer=me.uv_layers.new()
        flat=np.array([uv[j] for face in f for j in face],dtype='f')
        layer.data.foreach_set('uv',flat.ravel())
    ob=obj(name,me)
    me.materials.append(m)
    ob.visible_shadow=False
    return ob
def mat(name):
    global nt
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nt=m.node_tree
    nt.nodes.clear()
    return m
def node(name,x,y):
    n=nt.nodes.new('ShaderNode'+name)
    n.location=(x,y)
    return n
def put(n,k,v):
    if hasattr(v,'node'):nt.links.new(v,n.inputs[k])
    else:n.inputs[k].default_value=v
    return n
def op(kind,a,b,x,y):
    n=node('Math',x,y)
    n.operation=kind
    put(n,0,a)
    put(n,1,b)
    return n.outputs[0]
def mix(a,b,t,x,y):
    p=node('MixShader',x,y)
    put(p,1,a)
    put(p,2,b)
    put(p,0,t)
    return p.outputs[0]
def emit(a,b,x,y):
    p=node('Emission',x,y)
    put(p,0,a)
    put(p,1,b)
    return p
def done(a,x=800):
    put(node('OutputMaterial',x,0),'Surface',a)
def glow(name,color,power):
    m=mat(name)
    n=emit((*color,1),power,100,0)
    done(n.outputs[0],390)
    try:m.cycles.emission_sampling='NONE'
    except:pass
    return m,n
def animate(n,values):
    for f,b in values:
        n.inputs[1].default_value=b
        n.inputs[1].keyframe_insert(data_path='default_value',frame=f)
def putmat(o,m):
    o.data.materials.append(m)
    return o
def curve(name,pts,r,m,taper=0):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='3D'
    cu.bevel_depth=r
    cu.bevel_resolution=2
    cu.use_fill_caps=True
    s=cu.splines.new('POLY')
    s.points.add(len(pts)-1)
    for i,p in enumerate(pts):
        s.points[i].co=(*p,1.)
        if taper:s.points[i].radius=.008+.992*sin(pi*i/(len(pts)-1))**taper
    ob=putmat(obj(name,cu),m)
    ob.visible_shadow=False
    return ob
def area(name,p,target,col,watt,w,h):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.color=col
    data.energy=watt
    data.size=w
    data.size_y=h
    data.use_shadow=False
    ob=obj(name,data)
    ob.location=p
    ob.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    ob.visible_glossy=False
    return ob
white=(.69,.795,1.)
blue=(.023,.116,1.)
lime=(.72,1.,.014)
H=1.57
YH=.59
def pos(u,v,y):
    return Vector(((u-.5)*(16+y),y,H+(YH-v)*(16+y)*9/16))
group('01     /     Camera')
cam=obj('Iris     /     36 mm',bpy.data.cameras.new('Perspective'))
sc.camera=cam
cam.data.lens=36
cam.data.shift_y=(YH-.5)*9/16
cam.data.clip_end=350
def camera(f,x,y,z,aim):
    cam.location=(x,y-16,H+z)
    cam.rotation_euler=(pi/2,0,-math.atan((aim-x)/(16-y)))
    for key in ['location','rotation_euler']:cam.keyframe_insert(data_path=key,frame=f)
camera(1,-1.35,-.32,.12,-.19)
camera(53,-.104,-.083,.024,-.006)
camera(62,0,0,0,0)
camera(72,.065,.066,-.014,.009)
camera(96,.434,.34,-.07,.035)
sc.frame_set(62)
sc.world=bpy.data.worlds.new('Ink')
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.008,.010,.015,1.)
def bake(name,a):
    img=bpy.data.images.new(name,width=a.shape[1],height=a.shape[0],alpha=False,float_buffer=False)
    img.colorspace_settings.name='Non-Color'
    arr=np.ones((*a.shape[:2],4),'f')
    arr[:,:,:3]=np.clip(np.sqrt(a/5.),0,1)
    img.pixels.foreach_set(arr.ravel())
    img.update()
    img.pack()
    return img
def usebake(img,x=-850,y=0):
    tex=node('TexImage',x,y)
    tex.image=img
    tex.extension='EXTEND'
    t=node('VectorMath',x+330,y)
    t.operation='MULTIPLY'
    put(t,0,tex.outputs[0])
    put(t,1,tex.outputs[0])
    return t.outputs[0]
def coords(w,h):
    a,b=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
    return a[:,:,None],b[:,:,None]
def G(a,b):
    return np.exp(-(a/b)**2)
C=np.array(white)
B=np.array(blue)
L=np.array(lime)
group('02     /     Chamber')
a,b=coords(1500,512)
sky=(np.array([.008,.010,.014])+G(a-.616,.125)*G(b-.409,.123)*C*.092+G(a-.432,.32)*G(b-.26,.25)*C*.005+G(a-.69,.29)*G(b-.321,.087)*B*.019)
back=mat('Indigo     /     Cove')
done(emit(usebake(bake('Dusk',sky)),5,40,0).outputs[0])
geom('Backdrop',[pos(u,v,60) for u,v in ((-.22,1.12),(1.22,1.12),(1.22,-.3),(-.22,-.3))],[(0,1,2,3)],back,[(0,0),(1,0),(1,1),(0,1)])
m=mat('Black     /     Basalt')
bs=node('BsdfPrincipled',0,0)
put(bs,'Base Color',(.105,.121,.158,1))
put(bs,'Roughness',.155)
put(bs,'Metallic',.585)
put(bs,'Emission Color',(.006,.007,.011,1))
put(bs,'Emission Strength',1.)
tex=node('TexCoord',-1170,0)
mapn=node('VectorMath',-965,0)
mapn.operation='MULTIPLY'
put(mapn,0,tex.outputs['Object'])
put(mapn,1,(1.,4.7,1.))
noi=node('TexNoise',-740,0)
put(noi,'Vector',mapn.outputs[0])
put(noi,'Scale',7.)
put(noi,'Detail',5)
bump=node('Bump',-340,0)
put(bump,'Strength',.36)
put(bump,'Distance',.014)
put(bump,'Height',noi.outputs[0])
put(bs,'Normal',bump.outputs[0])
done(bs.outputs[0],430)
geom('Ground     /     water-polished',[(-80,-22,0),(80,-22,0),(80,44,0),(-80,44,0)],[(0,1,2,3)],m)

def lerp(a,b,t):return (1-t)*a+t*b
def spline(ctrl,t):
    # Two cubic segments with a common tangent.
    a,b,c,d=ctrl[:4] if t<.5 else ctrl[3:]
    h=2*t if t<.5 else 2*t-1
    return a*(1-h)**3+3*b*(1-h)**2*h+3*c*h*h*(1-h)+d*h**3
def blade(k,t,v,side):
    if not side:
        top0=[[.317,.83],[.389,.535],[.57,.211],[.72,.154],[.913,.08],[.903,.263],[.68,.422]]
        bot0=[[.514,.83],[.586,.59],[.615,.347],[.749,.281],[.858,.227],[.832,.316],[.68,.422]]
        top1=[[.645,.68],[.533,.49],[.405,-.084],[.652,-.135],[.969,-.20],[.94,.246],[.68,.422]]
        bot1=[[.689,.692],[.611,.473],[.586,.04],[.708,-.018],[.896,-.107],[.913,.252],[.68,.422]]
        y=lerp(-4.52,17.6,k)+sin(pi*t)*lerp(6.,-9.,k)+t*(-2.9*k+1.5)+v*(1.6*sin(pi*t)-1.66)
    else:
        top0=[[.963,.752],[.849,.612],[.817,.579],[.690,.570],[.574,.562],[.549,.513],[.68,.422]]
        bot0=[[.694,.752],[.774,.641],[.641,.616],[.602,.567],[.569,.526],[.574,.497],[.68,.422]]
        top1=[[.807,.67],[.926,.601],[1.125,.473],[1.034,.417],[.902,.336],[.799,.337],[.68,.422]]
        bot1=[[.721,.67],[.854,.611],[.868,.496],[.779,.468],[.717,.448],[.649,.443],[.68,.422]]
        y=lerp(1.28,19,k)+sin(pi*t)*lerp(-3.,-10.,k)+8.2*t*t+v*.41
    top=lerp(np.array(top0),np.array(top1),k)
    bot=lerp(np.array(bot0),np.array(bot1),k)
    u,w=lerp(spline(top,t),spline(bot,t),v)
    w+=(YH+H/(16+y)*16/9-top[0][1])*(max(0,1-t*2))**3
    return pos(u,w,y)
def lens(name,k,side,front):
    a,b=coords(1024 if front else 512,160 if front else 64)
    # Ornamental radiance is generated in material space. Subtle mirror finish on top.
    h=.335+.19*k+.14*b+.06*side
    f=G(a-h,.083)*.49+G(a-h+.004,.022)*.051+G(a-.76+.12*k-b*.1,.084)*.21
    f+=G(a-.135+.25*k-.1*b,.084)*.12+G(b-.94,.24)*.045+G(a,.023)*.08
    f+=G(a-h-.038,.005)*.095+G(a-.122-.33*b+.2*k,.026)*.06
    val=(.006+f*.39+G(a-h+.021,.038)*.043+G(a-.58+.31*b,.14)*G(b,.14)*.21)*C
    val+=G(a-.22+k*.157-b*.108,.105)*B*(.045+.012*side)
    val+=G(a-.92+.22*k+b*.07,.056)*B*.08
    val+=G(1-a,.088)*L*.37*(1-k)**2
    val+=G(a-.16-.21*b+.14*k,.025)*C*.093+G(a-.07-.18*b,.052)*C*.052
    val+=G(a-.05,.077)*G(b-.985,.125)*B*.43+G(a,.14)*G(b,.066)*C*.42
    val+=G(a-.31-.25*b+.27*k,.216)*G(b-.955,.065)*B*.33+G(a-.18+.35*k-b*.36,.054)*G(b-.95,.063)*C*.48
    val+=G(a-.49+.19*k+b*.075,.023)*G(b,.28)*C*.38
    val+=G(a-.54-.28*k-.19*b,.18)*G(b,.09)*C*.23+G(a-.52-.23*k-.19*b,.16)*G(b-.74,.06)*C*.12
    val=val*(.68 if front else .435-.358*k)
    if front:
        val+=G(a-.17+.020*b,.17)*G(b-.965,.014)*C*.45
        val+=G(a-.49+.17*b,.007)*C*.078*G(b-.31,.29)
        val+=G(a-.39+.12*b,.015)*C*.052*G(b-.55,.21)
        val+=G(a-.42+.11*b,.004)*C*.052*G(b-.55,.21)
        val+=G(a-.334+.20*b,.19)*B*.14*G(b-.88,.13)
        val+=G(a-.25+.095*b,.12)*C*.043*G(b-.75,.13)
        val+=G(a-.33+.26*b,.087)*C*.24*G(b-.63,.34)
        val+=G(a-.335+.26*b,.007)*C*.143*G(b-.76,.31)
        val+=G(a-.385+.22*b,.0027)*C*.051*G(b-.78,.44)
        val+=G(a-.515+.083*b,.033)*C*.69*G(b-.06,.28)
        val+=G(a-.66+.17*b,.073)*C*.29*G(b-.76,.21)
        val+=G(a-.22-.2*b,.031)*B*.24*G(b-.10,.20)
        val+=G(b,.016)*G(a-.33,.15)*C*.67+G(b-1,.031)*G(a-.35,.13)*C*.72
        val+=G(a-.108,.115)*G(b-.981,.062)*B*.43+G(a,.077)*G(b,.115)*C*.66
    else:
        val+=G(a-.335+.26*b+.08*k,.087)*G(b-.7,.36)*C*.18*G(k,.34)
        val+=G(a-.569+.21*b+.19*k,.07)*G(b,.095)*C*.38*G(k,.78)
    im=bake(name+'   /   luminance',val)
    m=mat(name)
    vec=usebake(im)
    n=emit(vec,5.,-230,140)
    if front:
        tc=node('TexCoord',-1810,834)
        grain=node('TexNoise',-1530,860)
        put(grain,'Vector',tc.outputs['Object'])
        put(grain,'Scale',113)
        put(grain,'Detail',2)
        micro=op('MULTIPLY_ADD',grain.outputs[0],3.,-1220,750)
        micro.node.inputs[2].default_value=3.5
        put(n,1,micro)
    if front or k<.53:
        # A narrow key travels across the tangent and lifts the rim
        uv=node('TexCoord',-1570,-490)
        sep=node('SeparateXYZ',-1350,-490)
        put(sep,0,uv.outputs['UV'])
        yy=op('MULTIPLY',sep.outputs[1],.252,-1150,-551)
        xx=op('ADD',sep.outputs[0],yy,-922,-492)
        off=op('SUBTRACT',xx,.42,-706,-497)
        for frame,p in [(1,.22),(23,.32),(51,.527),(62,.548),(84,.597),(97,.682)]:
            off.node.inputs[1].default_value=p-.18*k+side*.148
            off.node.inputs[1].keyframe_insert('default_value',frame=frame)
        ab=op('ABSOLUTE',off,0,-486,-486)
        fall=node('ValToRGB',-247,-470)
        put(fall,0,ab)
        grad=fall.color_ramp
        grad.elements[0].color=(2.,2.5,3.,1.)
        grad.elements[1].position=.107
        grad.elements[1].color=(0.,0.,0.,1.)
        grad.elements.new(.008).color=(.38,.46,.65,1)
        grad.elements.new(.03).color=(.04,.07,.14,1)
        ray=emit(fall.outputs[0],(.54 if front else .164)*(1-k),92,-430)
        ad=node('AddShader',320,-155)
        put(ad,0,n.outputs[0])
        put(ad,1,ray.outputs[0])
        n=ad
    tr=node('BsdfTransparent',-220,370)
    put(tr,0,(.74,.84,.99,1.))
    mir=node('BsdfAnisotropic',-200,-80)
    put(mir,'Roughness',.114)
    put(mir,'Color',(.6,.76,1.,1))
    v=mix(n.outputs[0],mir.outputs[0],.085,560,0)
    done(mix(v,tr.outputs[0],.415 if front else .39,778,0),1020)
    m.cycles.emission_sampling='NONE'
    return m
ice,rn=glow('Rhodium',white,1.34)
steel,_=glow('Titanium',(.35,.46,.67),.4)
ion,r=glow('Limelight',lime,5)
animate(r,[(1,.18),(31,.21),(53,1.05),(62,6.),(70,1.5),(91,.24),(97,.23)])
cobalt,rr=glow('Cornflower',blue,3.4)
def make(side,count):
    group('04     /     Return' if side else '03     /     Wave')
    for j in range(count):
        k=(j/(count-1))**1.10
        tag=('B' if side else 'A')+' %02d'%(j+1)
        n,d=140,10
        Q=[blade(k,i/n,l/d,side) for i in range(n+1) for l in range(d+1)]
        F=[(a,a+d+1,a+d+2,a+1) for i in range(n) for a in range(i*(d+1),i*(d+1)+d)]
        UV=[(i/n,l/d) for i in range(n+1) for l in range(d+1)]
        m=lens(tag+'    /    Quartz',k,side,j==0)
        o=geom(tag+'    /    Lamina',Q,F,m,UV)
        p=Q[::d+1]
        q=Q[d::d+1]
        curve(tag+'    /    Crown',p,.009 if j==0 else .004,ice if j==0 else steel)
        curve(tag+'    /    Inside',q,.007 if j==0 else .0038,ice if j<2 else steel)
        curve(tag+'    /    Facet',p[20+j:74+j*2],.014 if j==0 else .0075,ice,.65)
        curve(tag+'    /    Refract',q[12:57],.012 if j==0 else .006,cobalt,.92)
        if j<4:
            curve(tag+'    /    Tip',q[-24:],.010,ion,.56).visible_glossy=False
        if j==0:
            curve(tag+'    /    Heel',p[0:24],.014,ice,.62)
            curve(tag+'    /    Stem',q[0:21],.018,cobalt,.52)
            curve(tag+'    /    Sliver',Q[2::d+1][:64],.004,steel)
            curve(tag+'    /    Sill',Q[:d+1],.009,ice)
            area(tag+'    /    Toe',p[0]+Vector((0,.38,.21)),p[0]-Vector((.24,.8,0)),white,15.,.34,.18)
            area(tag+'    /    Bounce',q[0]+Vector((0,.22,.22)),q[0]-Vector((0,.55,0)),blue,22.,.2,.22)
make(False,15)
make(True,9)
group('05     /     Baffles')
area('Key',(2,4,8),(2,1,0),white,90,6,.8)
area('Slash',(3.1,9,.84),(1.6,1,0),white,68,1.5,.55)
area('Wash',(1.,4.,.41),(.3,-2.,0),blue,30.,.36,.27)
area('Soft',(7,9,3),(4,6,0),white,73,1.,3.)

def wash(name,cen,w,h,power,color,axis='XZ',hide=False,streak=False):
    # Additive plane with a packed photometric falloff
    a,b=coords(512,256)
    if not streak:
        rad=np.sqrt(((a-.5)*2)**2+((b-.5)*2)**2)
        strength=G(rad,.36)*.063+G(rad,.14)*.21+G(rad,.044)*.79+G(rad,.018)*3.5
    else:
        strength=G(a-.5,.118)*G(b-.5,.333)*.45+G(a-.5,.38)*G(b-.5,.15)*.13+G(a-.5,.034)*G(b-.5,.36)*.45
    if name=='Clerestory': strength=.74*G(rad,.24)+.09*G(rad,.54)
    m=mat(name)
    vec=usebake(bake(name+'   /   falloff',strength*np.array(color)))
    n=emit(vec,power*5,-213,120)
    tr=node('BsdfTransparent',-213,330)
    add=node('AddShader',114,152)
    put(add,0,n.outputs[0])
    put(add,1,tr.outputs[0])
    done(add.outputs[0],350)
    m.cycles.emission_sampling='NONE'
    points=[cen+Vector((s*w,t*h if axis=='XY' else 0,0 if axis=='XY' else t*h)) for s,t in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
    ob=geom(name,points,[(0,1,2,3)],m,[(0,0),(1,0),(1,1),(0,1)])
    ob.visible_camera=not hide
    if not hide and axis=='XZ':ob.visible_glossy=False
    return n
group('07     /     Incident light')
for side in [False,True]:
    for l in [0,1]:
        foot=blade(0,0,l,side)
        foot.z=.012
        tag='Contact / %s.%s'%(side,l)
        wash(tag+'   pool',foot,3.65,3.9,.84 if l else .76,blue if l else white,'XY')
        wash(tag+'   haze',foot-Vector((.03,.04,0)),1.2,1.2,.61 if l else .46,blue if l else white)
        wash(tag+'   spill',foot+Vector((0,0,.59)),1.1,3.,1.28 if l else .73,blue if l else white,'XZ',True,True)
wash('Skylight',Vector((3.60,8.,.04)),5.,2.5,.68,white,'XZ',True,True)
wash('Return',Vector((3.60,8.,.04)),6.,12.,.8,white,'XY')
peak=blade(0,1,1,False)
peak.y-=.02
spark=wash('Convergence',peak,2.51,2.51,.72,lime)
animate(spark,[(1,.74),(35,.78),(53,3.),(62,9.1),(72,3.1),(94,.48)])
group('06     /     Signature')
def legend(text,font,mat,u,v,width,y,space):
    cu=bpy.data.curves.new(text,'FONT')
    cu.font=bpy.data.fonts.load('C:/Windows/Fonts/'+font+'.ttf',check_existing=True)
    cu.body=text
    cu.space_character=space
    if font=='GOTHIC':cu.space_word=1.23
    cu.resolution_u=20
    ob=putmat(obj(text,cu),mat)
    ob.rotation_euler=(pi/2,0,0)
    bpy.context.view_layer.update()
    sca=width*(16+y)/ob.dimensions.x
    ob.scale=(sca,sca,sca)
    ob.parent=cam
    ob.rotation_euler=(0,0,0)
    off=sca*ob.bound_box[0][0]
    for f,shift in [(1,.009),(62,0),(96,-.001)]:
        ob.location=((u-.5+shift)*(16+y)-off,(YH-v-shift)*(16+y)*9/16,-16-y)
        ob.keyframe_insert(data_path='location',frame=f)
    bpy.context.view_layer.update()
    ob.visible_shadow=False
    ob.visible_glossy=False
    return ob
pearl,lit=glow('Pearl',(.91,.95,1.),2.1)
mist,_=glow('Fog',(.6,.71,.88),.82)
legend('NQS','GOTHICB',pearl,.061,.105,.049,-.25,1.025)
legend('Nguyễn Quang Sáng','segoeui',mist,.138,.102,.143,-.25,1.035)
def ink():
    m=mat('Mother of pearl')
    uv=node('TexCoord',-653,0)
    sp=node('SeparateXYZ',-438,0)
    put(sp,0,uv.outputs[0])
    g=node('ValToRGB',-181,50)
    put(g,0,sp.outputs[0])
    gr=g.color_ramp
    gr.interpolation='EASE'
    gr.elements[0].color=(.37,.42,.49,1.)
    gr.elements[1].color=(1.8,1.87,2.,1.)
    gr.elements.new(.42).color=(1.4,1.51,1.61,1.)
    gr.elements.new(.78).color=(.58,.66,.8,1.)
    done(emit(g.outputs[0],1.62,211,0).outputs[0],510)
    m.cycles.emission_sampling='NONE'
    return m
st=ink()
title1=legend('See beyond','GOTHIC',st,.061,.388,.314,-.5,.96)
title2=legend('the code.','GOTHIC',st,.061,.496,.238,-.5,.96)
title2.scale=title1.scale
legend('Nhìn xa hơn dòng code.','segoeui',mist,.063,.572,.218,-.45,1.045)

slash=curve('Light cut',[(.120-.5,(YH-.106)*9/16,-1.),(.128-.5,(YH-.066)*9/16,-1.)],.00038,mist,0)
slash.parent=cam
slash.visible_glossy=False
for f,shift in [(1,.009),(62,0),(96,-.001)]:
    slash.location=(shift,-shift*9/16,0)
    slash.keyframe_insert(data_path='location',frame=f)
group('08     /     Witness')
# 1.8 m at 1:2.4, on the far catwalk, facing the aperture
sz=.67
step=Vector((3.295,4.54,.000))
def silhouette(name,rings,m):
    v=[]
    for z,x,y,rx,ry in rings:
        for l in range(18):
            phi=l*2*pi/18
            v.append(step+sz*Vector((x+rx*cos(phi),y+ry*sin(phi),z)))
    f=[(j*18+l,j*18+(l+1)%18,j*18+18+(l+1)%18,j*18+18+l) for j in range(len(rings)-1) for l in range(18)]
    f.extend([tuple(range(17,-1,-1)),tuple(range(len(v)-18,len(v)))])
    ob=geom(name,v,f,m)
    return ob
cloth,_=glow('Melton',(.005,.007,.013),1.)
silhouette('Collar',[(.389,-.006,0,.097,.078),(.54,-.003,0,.089,.068),(.63,.003,0,.079,.058),(.78,.013,.008,.11,.076),(.811,.011,.012,.102,.057),(.85,.013,.014,.045,.039),(.888,.011,.016,.038,.035)],cloth)
silhouette('Gaze',[(.852,.012,.022,.035,.048),(.876,.005,.021,.051,.055),(.918,0,.023,.063,.07),(.969,-.006,.015,.06,.061),(.994,-.006,.014,.036,.033),(1.,-.005,.013,.01,.012)],cloth)
for s in [-1,1]:
    silhouette('Sleeve',[(.438,.116*s,.06,.011,.018),(.509,.12*s,.029,.025,.026),(.622,.128*s,-.012,.029,.026),(.747,.112*s+.009,.0,.031,.042),(.818,.078*s+.008,.006,.027,.034)],cloth)
    silhouette('Pleat',[(.036,.067*s,0,.021,.016),(.089,.067*s,-.005,.032,.029),(.282,.05*s,-.014*s,.034,.032),(.421,.043*s,.004,.048,.05),(.565,.04*s,.0,.048,.057)],cloth)
    silhouette('Sole',[(0,.069*s,.012,.026,.073),(.022,.068*s,.012,.027,.072),(.054,.067*s,-.004,.026,.028)],cloth)
    curve('Rim', [step+sz*Vector((.124*s,.028,.555)),step+sz*Vector((.138*s,-.01,.706)),step+sz*Vector((.117*s,.002,.796))],.002,steel)
wash('Clerestory',step+Vector((.29,2.,.263)),6.5,3.9,.53,white)
wash('Apron',step+Vector((.13,1.8,.013)),4.2,3.7,.92,white,'XY')

for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.region_3d.view_perspective='CAMERA'
            a.spaces.active.overlay.show_overlays=False
def render(f,w,samples,name):
    sc.frame_set(f)
    R.resolution_x=w
    R.resolution_y=w*9//16
    c.samples=samples
    R.filepath=str(out/name)
    bpy.ops.render.render(write_still=True)
    print('SAVED',R.filepath,flush=True)

# Freeze the local type as editable Bezier outlines. No system font files travel in the scene.
bpy.ops.object.select_all(action='DESELECT')
for txt in [o for o in sc.objects if o.type=='FONT']:
    txt['Source wording']=txt.data.body
    txt['Typeface']=txt.data.font.name
    txt.select_set(True)
    bpy.context.view_layer.objects.active=txt
    bpy.ops.object.convert(target='CURVE')
    bpy.ops.object.select_all(action='DESELECT')
for m in bpy.data.fonts[:]:
    if not m.users and m.filepath!='<builtin>':bpy.data.fonts.remove(m)
sc.frame_set(62)
sc.timeline_markers.new('Parallax',frame=1)
sc.timeline_markers.new('Sweep',frame=29)
sc.timeline_markers.new('Convergence    /    HERO',frame=62)
sc.timeline_markers.new('Release',frame=96)
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=2.68
sc['Title']='Iris   /   Điểm tụ'
sc['Key']='Camera 01  •  Wave 03  •  Return 04  •  Signature 06  •  Incident light 07  •  Witness 08'
sc['Timing']='24 fps    |    01 – 96    |    hero 62'
bpy.context.view_layer.objects.active=cam
cam.select_set(True)
cam.data.passepartout_alpha=1.
for scr in bpy.data.screens:
    for a in scr.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.shading.color_type='RANDOM'
            a.spaces.active.shading.light='STUDIO'
            a.spaces.active.region_3d.view_camera_zoom=8
for ob in sc.objects:
    if ob.name.startswith(('Contact','Return','Skylight','Convergence','Clerestory','Apron','Backdrop')):ob.display_type='WIRE'
R.resolution_x=3840
R.resolution_y=2160
R.filepath='//new-take/iris_'
R.image_settings.color_depth='8'
R.use_overwrite=False
c.samples=112
scene=out/'NQS-Iris-v02.blend'
assert not scene.exists()
assert 'FINISHED' in bpy.ops.wm.save_as_mainfile(filepath=str(scene),compress=True)
print('MASTER',scene,len(sc.objects),len(bpy.data.images),flush=True)
