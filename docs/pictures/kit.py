import bpy, math, random, sys
from mathutils import Vector
R=random.Random(7)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global M,B; M={}; B={}
def hexc(h,a=1): 
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(a,)
def mat(n,color,rough=.6,metal=0,emit=None,es=0,coat=0,spec=.5,noise=0,nscale=2,alpha=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; p=t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value=hexc(color); p.inputs["Roughness"].default_value=rough; p.inputs["Metallic"].default_value=metal
    p.inputs["Coat Weight"].default_value=coat; p.inputs["Coat Roughness"].default_value=.03; p.inputs["Specular IOR Level"].default_value=spec
    if emit: p.inputs["Emission Color"].default_value=hexc(emit); p.inputs["Emission Strength"].default_value=es
    if noise:
        x=t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value=nscale; x.inputs["Detail"].default_value=6
        g=t.nodes.new("ShaderNodeTexCoord"); t.links.new(g.outputs["Object"],x.inputs["Vector"])
        r=t.nodes.new("ShaderNodeValToRGB"); c=hexc(color); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
        r.color_ramp.elements[0].color=tuple(v*(1-noise) for v in c[:3])+(1,); r.color_ramp.elements[1].color=tuple(min(1,v*(1+noise)) for v in c[:3])+(1,)
        t.links.new(x.outputs["Fac"],r.inputs["Fac"]); t.links.new(r.outputs["Color"],p.inputs["Base Color"])
    if alpha is not None:
        p.inputs["Alpha"].default_value=alpha
    M[n]=m
def interior(n):
    """Rooms aren't evenly bright: brighter near ceiling lights, darker where furniture and people are."""
    t=M[n].node_tree; p=t.nodes["Principled BSDF"]; g=t.nodes.new("ShaderNodeTexCoord"); x=t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value=.9; x.inputs["Detail"].default_value=3; t.links.new(g.outputs["Object"],x.inputs["Vector"])
    r=t.nodes.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value=.32; r.inputs["From Max"].default_value=.68; r.inputs["To Min"].default_value=.12; r.inputs["To Max"].default_value=1.9*p.inputs["Emission Strength"].default_value; t.links.new(x.outputs["Fac"],r.inputs["Value"]); t.links.new(r.outputs["Result"],p.inputs["Emission Strength"])
def ripple(n,scale,dist):
    t=M[n].node_tree; p=t.nodes["Principled BSDF"]; g=t.nodes.new("ShaderNodeTexCoord"); mp=t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(1,3.2,1); x=t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value=scale; x.inputs["Detail"].default_value=4; b=t.nodes.new("ShaderNodeBump"); b.inputs["Distance"].default_value=dist; b.inputs["Strength"].default_value=.35
    t.links.new(g.outputs["Object"],mp.inputs["Vector"]); t.links.new(mp.outputs["Vector"],x.inputs["Vector"]); t.links.new(x.outputs["Fac"],b.inputs["Height"]); t.links.new(b.outputs["Normal"],p.inputs["Normal"])
def materials(dusk):
    e=1 if dusk else 0
    mat("white","#E9E6DF",.75,noise=.05,nscale=.6); mat("stone","#B8A48C",.8,noise=.16,nscale=1.4); mat("timber","#8A5A34",.55,noise=.25,nscale=5); mat("dark","#2C333B",.5); mat("concrete","#A9A8A3",.85,noise=.1,nscale=.8)
    mat("glass","#0E1B28",.04,metal=.0,spec=1,coat=1); mat("rail","#BFD6DE",.03,alpha=.28,coat=1); mat("metal","#3A3F45",.35,metal=1)
    for i,(c,s) in enumerate((("#FFA24A",1.25),("#FFB868",.85),("#FF8F38",.6))): mat(f"lit{i}","#40301E" if dusk else "#26323B",.25,emit=c,es=s*e,coat=1)
    mat("curtain","#CFC7B8",.7,emit="#FFD9A3",es=.12*e,coat=1)
    for i in range(3): interior(f"lit{i}")
    mat("grass","#5E6B3C",.95,noise=.3,nscale=.35); mat("road","#3B3D40",.85,noise=.12,nscale=.5); mat("line","#D8D6CF",.8); mat("pave","#B9B2A6",.85,noise=.08,nscale=1); mat("soil","#A5815A",.95,noise=.18,nscale=.25)
    mat("water","#1B7C97",.03,coat=1,emit="#3BB9D6",es=.5*e); mat("lake","#0A2036",.03,spec=1,coat=0); ripple("lake",.35,.35); mat("lamp","#FFE2B0",.4,emit="#FFD08A",es=14*e); mat("bark","#4A3A2C",.9)
    for i,c in enumerate(("#3E6B2C","#56823A","#2F5A2B","#6E8F3C")):
        mat(f"leaf{i}",c,.6,noise=.3,nscale=1.2); p=M[f"leaf{i}"].node_tree.nodes["Principled BSDF"]; p.inputs["Subsurface Weight"].default_value=0
def box(m,x0,x1,y0,y1,z0,z1):
    v,f=B.setdefault(m,([],[])); n=len(v); v+=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    f+=[(n,n+3,n+2,n+1),(n+4,n+5,n+6,n+7),(n,n+1,n+5,n+4),(n+1,n+2,n+6,n+5),(n+2,n+3,n+7,n+6),(n+3,n,n+4,n+7)]
def flush(name="part",loc=(0,0,0),rot=0,bevel=0):
    out=[]
    for m,(v,f) in B.items():
        me=bpy.data.meshes.new(name+m); me.from_pydata(v,[],f); me.materials.append(M[m]); o=bpy.data.objects.new(name+m,me); o.location=loc; o.rotation_euler[2]=rot; bpy.context.collection.objects.link(o); out.append(o)
        if bevel and m in("white","stone","concrete"): b=o.modifiers.new("b","BEVEL"); b.width=bevel; b.segments=2; b.limit_method="ANGLE"
    B.clear(); return out
def pane(lit):
    r=R.random(); return f"lit{R.randrange(3)}" if r<lit else "curtain" if r<lit+.1 else "glass"
def facade(x0,x1,z0,h,y,side,lit,axis="x",bay=4.2,pier="white",door=False):
    """A run of windows set back between piers. side is the outward direction."""
    n=max(1,round((x1-x0)/bay)); w=(x1-x0)/n
    def bx(m,a0,a1,d0,d1,c0,c1):
        lo,hi=sorted((y+side*d0,y+side*d1)); box(m,a0,a1,lo,hi,c0,c1) if axis=="x" else box(m,lo,hi,a0,a1,c0,c1)
    for i in range(n):
        a=x0+i*w; t=.55; bx(pier,a,a+t,-.5,.0,z0,z0+h)
        g0,g1=a+t,a+w; k=2 if g1-g0<3 else 3; p=(g1-g0)/k; one=pane(lit)
        for j in range(k): bx(one if R.random()<.75 else pane(lit),g0+j*p+.04,g0+(j+1)*p-.04,-.42,-.34,z0+(.05 if door else .5),z0+h-.45)
        bx("dark",g0,g1,-.44,-.36,z0,z0+h); 
        if not door: bx("white",g0,g1,-.5,-.12,z0,z0+.5)
        bx("white",g0,g1,-.5,-.05,z0+h-.45,z0+h)
    bx(pier,x1-.01,x1+.3,-.5,0,z0,z0+h)
def tower(w,d,floors,fh=3.2,lit=.4,podium=2,accent="timber",bal=2.0,z=0):
    hw,hd=w/2,d/2
    if podium:
        box("stone",-hw-4,hw+4,-hd-4,hd+4,z,z+.4)
        for k in range(podium): facade(-hw-3,hw+3,z+.4+k*4.2,4.2,-hd-3,-1,min(1,lit+.45),bay=5,pier="stone",door=k==0); facade(-hd-3,hd+3,z+.4+k*4.2,4.2,hw+3,1,min(1,lit+.4),axis="y",bay=5,pier="stone"); facade(-hd-3,hd+3,z+.4+k*4.2,4.2,-hw-3,-1,min(1,lit+.4),axis="y",bay=5,pier="stone")
        z+=.4+podium*4.2; box("white",-hw-3.6,hw+3.6,-hd-3.6,hd+3.6,z-.3,z+.3); box("dark",-hw-2.6,hw+2.6,-hd-2.6,hd+2.6,z-8,z-.3)
        for _ in range(26): SH.append((R.uniform(-hw-3,hw+3),-hd-3.1,z+.3))
    box("dark",-hw+.6,hw-.6,-hd+.6,hd-.6,z,z+floors*fh)
    split=w*.22
    for k in range(floors):
        zz=z+k*fh
        facade(-hw,hw,zz,fh,-hd,-1,lit,door=True); facade(-hd,hd,zz,fh,hw,1,lit,axis="y"); facade(-hd,hd,zz,fh,-hw,-1,lit,axis="y"); 
        # balconies in two bands, with a planted break that shifts up the building
        for a,b in ((-hw+.2,-split),(split,hw-.2)):
            out=bal+(.7 if (k//3)%2==(a<0) else 0)
            box("white",a,b,-hd-out,-hd,zz-.22,zz+.06); box("rail",a+.05,b-.05,-hd-out+.02,-hd-out+.05,zz+.06,zz+1.1); box("metal",a,b,-hd-out,-hd-out+.07,zz+1.1,zz+1.16)
            box("rail",b-.08,b-.05,-hd-out,-hd,zz+.06,zz+1.1); box("rail",a+.05,a+.08,-hd-out,-hd,zz+.06,zz+1.1)
            if k%3==1: 
                for _ in range(5): SH.append((R.uniform(a+.4,b-.4),-hd-out+.4,zz+.1))
        box("white",hw,hw+1.3,-hd*.3,hd*.45,zz-.2,zz+.05); box("rail",hw+1.25,hw+1.28,-hd*.3,hd*.45,zz+.05,zz+1.1)
    H=z+floors*fh
    for s in(-1,1): box(accent,s*split-.35,s*split+.35,-hd-1.0,-hd,z,H+2.2)
    box("white",-hw-.3,hw+.3,-hd-bal,hd+.3,H-.2,H+.25)
    for a in((-hw-.3,hw+.3,-hd-.3,-hd),(-hw-.3,hw+.3,hd,hd+.3),(-hw-.3,-hw,-hd,hd),(hw,hw+.3,-hd,hd)): box("white",*a,H,H+1.2)
    box("stone",-w*.2,w*.18,-hd*.4,hd*.5,H,H+4); box("white",-w*.23,w*.21,-hd*.48,hd*.56,H+4,H+4.3)
    for i in range(7): box("metal",-hw+1,-w*.23,-hd+1+i*1.1,-hd+1.12+i*1.1,H+3,H+3.2)
    box("metal",-hw+1,-hw+1.15,-hd+1,-hd+1.15,H,H+3); box("metal",-w*.23-.15,-w*.23,-hd+1,-hd+1.15,H,H+3)
SH=[]
def villa(lit=.6,flip=1,v=0):
    """A two-storey house: stone base, white upper box pushed forward, timber screen."""
    f=flip
    def X(a,b): return (a,b) if f>0 else (-b,-a)
    box("dark",*X(-5.4,5.4),-3.9,4,0,6.3)
    facade(*X(-6,1.6),0,3.2,-4,-1,.95 if lit>.3 else lit,bay=3.9,pier="stone",door=True); box("stone",*X(1.6,6),-4.05,-3.6,0,3.2)
    for s in(-1,1): facade(-4,4.3,0,3.2,s*6,s,lit,axis="y",pier="stone")
    box("white",*X(-6.4,6.2),-5.6,4.4,3.2,3.55); box("white",*X(-6.4,6.2),-5.8,4.4,6.55,6.95)
    facade(*X(-6.2,2.2),3.55,3,-4.6,-1,lit,bay=4.2,door=True)
    for s in(-1,1): facade(-4.6,4.3,3.55,3,s*6.1,s,lit,axis="y")
    for i in range(15): a=2.5+i*.25; box("timber",*X(a,a+.12),-5.3,-5.15,3.55,6.55)
    box("rail",*X(-6.3,2.2),-5.6,-5.57,3.55,4.6); box("metal",*X(-6.3,2.2),-5.62,-5.55,4.6,4.66); box("white",*X(-6.4,-6.1),-5.8,-5.4,0,6.6)
    box("concrete",*X(-6.5,6.3),-7.2,-4,0,.14); box("stone",*X(3.1,5.4),-1,3,6.95,9); box("white",*X(2.8,5.7),-1.4,3.4,9,9.25)
    for i in range(6): SH.append((f*(2+i*.75),-6.2,.1))
TREES=[]
def make_trees():
    for t in range(5):
        v,f=[],[]; mats=[]
        def tri(c,s):
            n=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(.4,1))).normalized(); a=n.orthogonal().normalized(); b=n.cross(a); r=R.uniform(0,6.28); a,b=a*math.cos(r)+b*math.sin(r),b*math.cos(r)-a*math.sin(r); k=len(v)
            v.extend([c-a*s,c+b*s*.5,c+a*s,c-b*s*.5]); f.append((k,k+1,k+2,k+3))
        h=R.uniform(6.5,9.5); blobs=[(Vector((R.uniform(-1.7,1.7),R.uniform(-1.7,1.7),h*R.uniform(.55,.98))),R.uniform(1.1,2.0)) for _ in range(13)]
        for c,r in blobs:
            for _ in range(900):
                d=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()*r*(R.random()**.33); d.z*=.72; tri(c+d,R.uniform(.11,.24))
        me=bpy.data.meshes.new(f"crown{t}"); me.from_pydata(v,[],f)
        for i in range(4): me.materials.append(M[f"leaf{i}"])
        me.polygons.foreach_set("material_index",[(R.randrange(4) if R.random()<.3 else t%3) for _ in f])
        bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=.2,radius2=.09,depth=h*.8,location=(0,0,h*.4)); tr=bpy.context.object; tm=tr.data; tm.transform(tr.matrix_world); tm.materials.append(M["bark"]); bpy.data.objects.remove(tr)
        TREES.append((me,tm))
    v,f=[],[]
    for _ in range(420):
        d=Vector((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(0,1)))).normalized()*.55*(R.random()**.4); k=len(v); n=Vector((R.gauss(0,1),R.gauss(0,1),1)).normalized(); a=n.orthogonal(); b=n.cross(a); s=R.uniform(.06,.13); v.extend([d-a*s,d+b*s*.5,d+a*s,d-b*s*.5]); f.append((k,k+1,k+2,k+3))
    me=bpy.data.meshes.new("shrub"); me.from_pydata(v,[],f)
    for i in range(4): me.materials.append(M[f"leaf{i}"])
    me.polygons.foreach_set("material_index",[R.randrange(4) for _ in f]); TREES.append(me)
def inst(me,loc,s=1,rz=None):
    o=bpy.data.objects.new("i",me); o.location=loc; o.scale=(s*R.uniform(.9,1.1),s*R.uniform(.9,1.1),s); o.rotation_euler[2]=R.uniform(0,6.28) if rz is None else rz; bpy.context.collection.objects.link(o); return o
def tree(x,y,s=1,z=0):
    c,t=TREES[R.randrange(5)]; a=R.uniform(0,6.28); s*=R.uniform(.85,1.15)
    for m in(c,t): inst(m,(x,y,z),s,a)
def shrub(x,y,s=1,z=0): inst(TREES[5],(x,y,z),s*R.uniform(.8,1.3))
def place(fn,x,y,rot=0,**k):
    SH.clear(); fn(**k); flush(loc=(x,y,0),rot=rot,bevel=.03); c,s=math.cos(rot),math.sin(rot)
    for a,b,z in SH: shrub(x+a*c-b*s,y+a*s+b*c,1,z)
    SH.clear()
def sky(stops,strength,sun=None):
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes["Background"]; bg.inputs["Strength"].default_value=strength
    g=t.nodes.new("ShaderNodeTexCoord"); s=t.nodes.new("ShaderNodeSeparateXYZ"); r=t.nodes.new("ShaderNodeValToRGB"); t.links.new(g.outputs["Generated"],s.inputs[0]); t.links.new(s.outputs["Z"],r.inputs["Fac"]); t.links.new(r.outputs["Color"],bg.inputs["Color"])
    e=r.color_ramp.elements; e[0].position=stops[0][0]; e[0].color=hexc(stops[0][1]); e[1].position=stops[-1][0]; e[1].color=hexc(stops[-1][1])
    for p,c in stops[1:-1]: e.new(p).color=hexc(c)
    if sun:
        l=bpy.data.lights.new("sun","SUN"); l.energy=sun["e"]; l.color=hexc(sun["c"])[:3]; l.angle=math.radians(sun.get("a",1.2)); o=bpy.data.objects.new("sun",l); o.rotation_euler=(math.radians(90-sun["el"]),0,math.radians(sun["az"])); bpy.context.collection.objects.link(o)
def clouds(): pass
def camera(loc,at,lens=35,shift=0):
    c=bpy.data.cameras.new("c"); c.lens=lens; c.shift_y=shift; c.clip_end=3000; o=bpy.data.objects.new("c",c); o.location=loc; d=Vector(at)-Vector(loc); o.rotation_euler=d.to_track_quat("-Z","Y").to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o
def render(path,w,h,spp,exposure=0,look="AgX - Medium High Contrast"):
    s=bpy.context.scene; s.render.engine="CYCLES"; c=s.cycles; c.device="CPU"; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser="OPENIMAGEDENOISE"; c.max_bounces=6; c.diffuse_bounces=3; c.glossy_bounces=3; c.transparent_max_bounces=10; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform="AgX"; s.view_settings.look=look; s.view_settings.exposure=exposure; s.render.image_settings.file_format="PNG"; s.render.filepath=path; s.render.threads_mode="AUTO"; bpy.ops.render.render(write_still=True)
