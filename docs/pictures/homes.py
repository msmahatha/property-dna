import sys; sys.path.insert(0,"/tmp/arch"); from kit import *; import kit,time
which,w,h,spp,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; reset(); materials(False); make_trees()
def day(az,el,e=4.2): sky([(0,"#E7E6DF"),(.05,"#D3E1EA"),(.2,"#93BEE2"),(.5,"#4785C6"),(1,"#245C9F")],.62,dict(e=e,c="#FFE3BE",el=el,az=az,a=.8))
def block(w,d,floors,fh=3.4):
    hw,hd=w/2,d/2; box("dark",-hw+.6,hw-.6,-hd+.6,hd-.6,0,floors*fh)
    for k in range(floors):
        z=k*fh; facade(-hw,hw,z,fh,-hd,-1,.1,bay=4.6,door=True,pier="stone" if k==0 else "white"); facade(-hw,hw,z,fh,hd,1,.1,bay=4.6,door=True); 
        for s in(-1,1): facade(-hd,hd,z,fh,s*hw,s,.1,axis="y",bay=4.6,pier="stone" if k==0 else "white")
        for s in(-1,1):
            if k: 
                box("white",-hw-.2,hw+.2,*sorted((s*hd,s*(hd+1.9))),z-.2,z+.08); box("rail",-hw,hw,*sorted((s*(hd+1.84),s*(hd+1.87))),z+.08,z+1.1); box("timber",-hw,hw,*sorted((s*(hd+1.82),s*(hd+1.9))),z+1.1,z+1.18)
                n=int(w/4.6)
                for i in range(n):
                    if (i+k)%2:
                        a=-hw+i*w/n
                        for q in range(12): box("timber",a+q*.19,a+q*.19+.09,*sorted((s*(hd+1.72),s*(hd+1.82))),z+.08,z+fh-.25)
                    else:
                        for _ in range(4): SH.append((-hw+(i+R.random())*w/n,s*(hd+1.5),z+.1))
    H=floors*fh; box("white",-hw-.7,hw+.7,-hd-2.2,hd+2.2,H-.1,H+.4); box("white",-hw,hw,-hd,hd,H+.4,H+1.2); box("grass",-hw+.4,hw-.4,-hd+.4,hd-.4,H+1.2,H+1.22); box("timber",-hw*.5,hw*.2,-hd*.6,hd*.6,H+3.6,H+3.75)
    for x in(-hw*.5,hw*.2-.2):
        for y in(-hd*.6,hd*.6-.2): box("timber",x,x+.2,y,y+.2,H+1.2,H+3.6)
    for _ in range(12): SH.append((R.uniform(-hw+1,hw-1),R.choice((-1,1))*(hd-.7),H+1.2))
if which=="tower":
    box("grass",-400,400,-200,600,-.3,0); box("pave",-60,60,-34,-12,0,.1); box("road",-400,400,-60,-46,0,.03); box("pave",-400,400,-46,-42,0,.14); flush()
    box("stone",-4,24,-31,-19,0,.5); box("water",-3.4,23.4,-30.4,-19.6,.4,.52); 
    for i in range(6): box("white",-1+i*4,1+i*4-.9,-17.6,-15.6,.1,.55); 
    flush()
    place(tower,0,8,.0,w=28,d=18,floors=26,lit=0); place(tower,-50,46,.0,w=26,d=18,floors=22,lit=0,accent="stone"); place(tower,52,62,0,w=26,d=18,floors=24,lit=0,accent="stone")
    for x,y,s in((-22,-24,1),(-28,-31,1.1),(-16,-33,.8),(28,-28,1),(34,-20,1.1),(30,-36,.9),(-36,-18,1.2),(42,-32,1.1),(-42,-34,1),(52,-24,1.2),(-52,-22,1.2),(10,-38,.8),(-6,-37,.8)): tree(x,y,s)
    for _ in range(90): tree(R.uniform(-130,130),R.uniform(26,34) if R.random()<.4 else R.uniform(80,130),R.uniform(1,1.8))
    for x in range(-58,60,1): shrub(x+R.uniform(-.4,.4),-40.5,1.2)
    day(-38,34); camera((-52,-118,9),(5,0,9),25,.2)
if which=="court":
    box("grass",-300,300,-200,400,-.3,0); box("pave",-24,24,-22,20,0,.08); flush()
    place(block,-22,2,math.pi/2,w=38,d=12,floors=4); place(block,22,2,math.pi/2,w=38,d=12,floors=4); place(block,0,29,0,w=50,d=13,floors=9)
    box("stone",-6,6,-14,8,0,.45); box("lake",-5.6,5.6,-13.6,7.6,.4,.47); 
    for i in range(6): box("pave",-1.4,1.4,-13+i*3.4,-11+i*3.4,.44,.56)
    for x in(-11.5,11.5):
        box("grass",x-2.6,x+2.6,-18,14,0,.25); box("stone",x-2.8,x+2.8,-18.2,-18,0,.5); box("timber",x-1.6,x+1.6,-21.4,-20.6,.1,.6)
    flush()
    for x,y,s in((-11.5,-13,.95),(-11.5,-4,.85),(-11.5,6,1),(11.5,-14,.9),(11.5,-3,1),(11.5,7,.85)): tree(x,y,s,.2)
    for _ in range(130): shrub(R.choice((-11.5,11.5))+R.uniform(-2.3,2.3),R.uniform(-17.6,13.6),1,.2)
    for _ in range(120):
        x,y=R.uniform(-120,120),R.uniform(-40,130)
        if abs(x)>38 or y>46: tree(x,y,R.uniform(1,1.8))
    for x in(-31,31,-37,38): tree(x,-28+R.uniform(-3,3),1.1)
    for x in range(-34,35): 
        if abs(x)>5: shrub(x,-24+R.uniform(-.3,.3),1.5)
    day(-52,38); camera((-13,-60,8.5),(1.5,4,8.5),30,.13)
if which=="plots":
    box("soil",-900,900,-300,1600,-.4,-.05); flush()
    for i in range(5): # rows of plots between roads
        y=i*44; box("road",-150,150,y-5,y+1,0,.05); box("pave",-150,150,y+1,y+3,0,.15); box("pave",-150,150,y-7,y-5,0,.15)
        for x in range(-150,150,6): box("line",x,x+2.4,y-2.1,y-1.9,.05,.06)
        for r in(0,1):
            y0=y+3+r*17
            for k in range(-9,10):
                x=k*15
                if abs(x)<7: continue
                box("grass" if R.random()<.72 else "soil",x-7.3,x+7.3,y0+.2,y0+16.6,0,.08)
                for a in((x-7.4,x+7.4,y0,y0+.18),(x-7.4,x-7.2,y0,y0+16.8)): box("white",*a,0,.75)
                box("white",x-7.45,x-7.1,y0-.05,y0+.3,0,1.3)
    box("road",-5,5,-120,230,.02,.07); 
    for y in range(-120,230,6): box("line",-.1,.1,y,y+2.4,.07,.08)
    for s in(-1,1): box("pave",s*6-1,s*6+1,-120,230,0,.16)
    # entrance
    for s in(-1,1): box("stone",s*10-2.4,s*10+2.4,-24,-20,0,7); box("white",s*28-16,s*28+16,-22.4,-21.9,0,2.2)
    box("white",-14,14,-25,-19,7,8.1); box("timber",-9,9,-25.1,-25,7.2,7.9); flush()
    for x,y,f in((-30,5+8,1),(-60,49+8,-1),(30,49+8,1),(45,5+8,-1),(-45,93+8,1),(60,93+8,1),(75,49+8,-1),(-90,5+8,1),(-105,93+8,1),(15,137+8,1)): place(villa,x,y+1.5,0,lit=.05,flip=f)
    for i in range(5):
        for x in range(-145,150,15):
            if abs(x)>10: tree(x+7.4,i*44+2+R.uniform(-.2,.2),.62); tree(x,i*44-6.3,.55)
    for y in range(-110,220,11):
        for s in(-1,1): tree(s*8.2,y,.8)
    for _ in range(330):
        a=R.uniform(-420,420); y=R.uniform(225,520); tree(a,y,R.uniform(1.3,2.4))
    for _ in range(90): tree(R.choice((-1,1))*R.uniform(165,330),R.uniform(-60,230),R.uniform(1,1.9))
    for _ in range(40): shrub(R.choice((-1,1))*R.uniform(13,44),-24.5,1.7)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160,y_subdivisions=30,size=1,location=(0,1100,-6)); o=bpy.context.object; o.scale=(2600,500,1); import mathutils.noise as N
    for v in o.data.vertices: v.co.z=max(0,1-abs(v.co.y)*2)*(40+75*(N.noise((v.co.x*7,v.co.y*2,3))+.5)+14*N.noise((v.co.x*40,v.co.y*9,1)))
    for p in o.data.polygons: p.use_smooth=True
    mat("hill","#6D8C86",1,noise=.12,nscale=.01); o.data.materials.append(kit.M["hill"])
    day(-48,33,4.6); camera((-46,-78,44),(8,48,0),30,0)
t=time.time(); render(out,w,h,spp,{"tower":.5,"court":.75,"plots":.35}[which],look="AgX - Medium High Contrast"); print("SECS",which,time.time()-t)
