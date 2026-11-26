from geometry import *

def tree(m,x,y,s,kind=0,ground=.23):
    colors=[('689456','7fa65e','527c4c'),('859e50','98ae62','6a894c'),('568658','6c9a69','457751'),('829555','98a760','708a4d')]
    a,b,c=colors[kind%4]; base=ground
    m.rod((x,y,base),(x+.06*s,y,base+1.56*s),.108*s,'866a46',7,r2=.060*s)
    for i in range(4):
        angle=i*1.57+.51
        xx=x+cos(angle)*s*.40; yy=y+sin(angle)*s*.38
        zz=base+s*(1.44+.14*(i%2))
        m.rod((x,y,base+.70*s),(xx,yy,zz),.066*s,'8e744d',6,r2=.025*s)
        m.ball(xx,yy,zz,.52*s,.51*s,(.50+.07*(i%3))*s,[a,a,c,b][i],9,5)
    m.ball(x-.06*s,y,base+1.88*s,.66*s,.65*s,.71*s,a,10,6)
    m.ball(x+.21*s,y-.12*s,base+2.07*s,.42*s,.44*s,.47*s,b,9,5)

def palm(m,x,y,s,ground=.22):
    ax=.24*s; ay=-.11*s; h=2.87*s
    for i in range(8):
        t=i/8; u=(i+1)/8
        m.rod((x+ax*t*t,y+ay*t,ground+h*t),(x+ax*u*u,y+ay*u,ground+h*u),(.112-.043*t)*s,['937c54','a18b5b'][i%2],8,r2=(.102-.04*t)*s)
    x+=ax; y+=ay; z=ground+h
    for i in range(10):
        a=i*2*pi/10+.35
        length=s*(1.34+.25*(i%3)); lean=(.48 if i%2 else .76)*s
        ca,sa=cos(a),sin(a)
        def spine(t): return (x+ca*length*t,y+sa*length*t,z+lean*sin(pi*t)-.39*s*t*t)
        for j in range(1,9):
            t=(j-1)/8; u=j/8
            p=spine(t); q=spine(u)
            half=.055*(.40+sin(pi*(t+.04)))*s
            for side in (-1,1):
                m.face([p,(p[0]-sa*half*side,p[1]+ca*half*side,p[2]-.014*s),(q[0]-sa*half*side,q[1]+ca*half*side,q[2]-.014*s),q],'689455')
            width=(.075+.15*sin(pi*(t+.035)))*s
            for side in (-1,1):
                # Individual overlapping pinnae with a folded central rib.
                end=(p[0]+ca*.30*s-sa*side*width,p[1]+sa*.30*s+ca*side*width,p[2]-.10*s)
                m.face([p,q,end],['477d4b','5e914e','709b55'][(i+j//4+(side+1)//2)%3])
    for i in range(3): m.ball(x+.12*cos(i*2.1),y+.12*sin(i*2.1),z-.04,.10*s,.10*s,.115*s,'978044',7,4)

def shrub(m,x,y,s,col='739051',ground=.24):
    m.ball(x,y,ground+.24*s,.48*s,.38*s,.35*s,col,8,5)

def bed(m,x,y,w,d):
    m.rounded(x,y,.20,w,d,.23,.13,'dfd0ad')
    m.rounded(x,y,.33,w-.15,d-.15,.19,.05,'90a66a')
    n=max(2,int(w/.51))
    for i in range(n):
        xx=x-w/2+.27+(w-.54)*i/max(1,n-1)
        shrub(m,xx,y,.68,['7e995a','88a168','779457'][i%3],.35)
        if i%2==0:
            for k in range(3):
                m.ball(xx+.15*cos(k*2.1),y+.12*sin(k*2.1),.62,.055,.055,.066,['e5b160','d4865a'][k%2],6,3)

def lamp(m,x,y,rotate=0):
    m.cylinder(x,y,.2,.104,.15,'7a8066',8)
    m.cylinder(x,y,.34,.044,1.27,'515f53',8)
    dx=.29*cos(rotate); dy=.29*sin(rotate)
    m.rod((x,y,1.56),(x+dx,y+dy,1.77),.035,'515f53',6)
    m.cylinder(x+dx,y+dy,1.67,.135,.077,'e9ce93',9)
    m.frustum(x+dx,y+dy,1.74,.159,.057,.084,'546855',9)

def bench(m,x,y,turn=0):
    old=m.origin,m.turn
    m.origin=(x,y,.23); m.turn=turn
    for xx in (-.34,.34):
        m.box(xx,0,0,.09,.32,.25,'62705e')
        m.rod((xx,-.14,.18),(xx,-.19,.56),.036,'63705d')
    for yy in (-.12,0,.12): m.box(0,yy,.24,.91,.087,.067,'a87746')
    for zz in (.40,.52): m.box(0,-.18,zz,.91,.065,.078,'ad8051')
    m.origin,m.turn=old

def hut(m,x,y,s,turn,col,stall=False):
    old=m.origin,m.turn,m.scale
    m.origin=(x,y,.22); m.scale=s; m.turn=turn
    m.box(0,0,0,2.04,1.66,.14,STONE)
    m.box(0,0,.14,1.88,1.48,1.02,col)
    for xx in (-.55,.54): m.box(xx,.76,.43,.39,.045,.42,GLASS)
    m.box(0,.765,.16,.32,.06,.68,DARK)
    hip(m,0,0,1.22,2.31,1.89,1.40,.09,.73,'b56c4b','d29261')
    if stall:
        for i in range(7):
            xx=-.82+i*.273
            m.face([(xx-.137,.77,1.02),(xx+.137,.77,1.02),(xx+.137,1.33,.80),(xx-.137,1.33,.80)],['d39b57','efddb3'][i%2])
        m.box(0,1.03,.14,1.57,.35,.38,'9e794d')
    m.origin,m.turn,m.scale=old

def bridge(m,x,y):
    for i in range(13):
        f=i/12; h=.28+.26*sin(f*pi)
        m.box(x,y-1.0+2*f,h,1.13,.165,.10,'bd9670' if i%2 else 'c6a17b')
    for s in (-1,1):
        xx=x+s*.54
        for i in range(5):
            f=i/4; yy=y-1.04+f*2.08; h=.29+.25*sin(f*pi)
            m.cylinder(xx,yy,h,.048,.44,'8a6f51',7)
            if i:
                last=(i-1)/4
                m.rod((xx,y-1.04+last*2.08,.73+.25*sin(last*pi)),(xx,yy,h+.44),.041,'aa8963',7)

def landscape(m):
    # The cutaway base features rounded corners, a warm stone edge, and a gently raised turf layer.
    for z,w,d,h,r,col in [(-.91,34.92,18.68,.18,1.31,'ae916a'),(-.73,35.19,18.93,.31,1.37,'c9ae85'),(-.42,35.28,19.02,.29,1.41,'dbc39c'),(-.13,35.28,19.02,.19,1.41,'a6ae78'),(.06,35.24,18.98,.12,1.38,'acbd82')]:
        m.rounded(0,-2.5,z,w,d+5.0,r,h,col)
    # Main avenue with a parade circle, and the two cross streets and rear service lane.
    road='93988d'; curb='ded8b9'
    m.rounded(0,-.08,.182,31.6,2.12,.66,.026,curb)
    m.rounded(0,-.08,.209,31.41,1.72,.63,.022,road)
    for xx in (-5.73,5.73):
        m.rounded(xx,-.15,.183,1.76,14.63,.56,.027,curb)
        m.rounded(xx,-.15,.231,1.38,14.42,.55,.022,road)
    for yy in (-7.12,6.52):
        m.rounded(0,yy,.184,29.37,1.38,.55,.026,curb)
        m.rounded(0,yy,.255,29.1,1.08,.48,.02,road)
    for xx in (-14.16,14.16):
        m.rounded(xx,-.26,.183,1.30,14.62,.49,.028,curb)
        m.rounded(xx,-.26,.240,1.03,14.35,.45,.021,road)
    for i in range(-15,16):
        if abs(i)>3 and abs(abs(i)-6)>.6 and abs(abs(i)-14)>.3:
            m.box(i,-.08,.278,.45,.052,.015,'f5ebc8')
    for xx in (-5.73,5.73):
        for yy in (-5.6,-4.2,-2.8,2.5,3.85,5.2): m.box(xx,yy,.278,.046,.49,.012,'eee5c6')
    for xx in (-7.12,7.18,-4.39,4.39):
        for j in range(6): m.box(xx,-.76+j*.27,.278,.38,.12,.012,'f4ead0')
    for xx in (-5.73,5.73):
        for yy in (-1.35,1.28):
            for j in range(5): m.box(xx-.53+j*.267,yy,.278,.12,.35,.015,'f4ead0')
    for x,w in [(-9.88,6.77),(0,8.23),(9.88,6.77)]:
        for y,d in [(-3.86,5.34),(3.77,5.31)]:
            m.rounded(x,y,.185,w,d,.27,.045,'d9d1af')
            m.rounded(x,y,.231,w-.27,d-.27,.22,.015,'b3bf88' if not (x==0 and y>0) else 'a1b67d')
    # Two lots open onto the north side of the former end street.
    for x, w in [(-6.5, 7.64), (6.15, 7.72)]:
        m.rounded(x, -10.35, .184, w, 5.27, .31, .048, 'd5c9a8')
        m.rounded(x, -10.35, .232, w-.25, 5.05, .24, .013, 'abb782')
        m.rounded(x-.20, -8.10, .245, 2.85, .94, .12, .027, 'e4d1aa')
        for side in (-1,1):
            lamp(m,x+3.37*side,-8.06,pi/2)
    # Pedestrian route behind the studios, joined to the rain garden and small warung.
    m.rounded(0, -12.87, .189, 24.25, .46, .17, .047, 'd4c7a5')
    m.rounded(-.12, -10.34, .19, .68, 5.32, .19, .047, 'ddcea9')
    for y in (-9.05,-11.33):
        bed(m,-1.19,y,1.25,1.16)
        bench(m,.63,y,pi/2)
    m.rounded(12.58,-10.28,.19,4.48,3.61,.88,.043,'c6b995')
    m.rounded(12.58,-10.28,.233,4.14,3.29,.78,.017,'87ae93')
    m.rounded(12.58,-10.28,.250,3.70,2.86,.72,.015,'85bdb1')
    for i in range(7):
        x=11.40+(i%4)*.55
        y=-10.57+(i//4)*.67
        m.cylinder(x,y,.267,.16 if i%2 else .21,.015,'8da76c',9)
        if i%3==0: m.ball(x+.08,y,.292,.069,.065,.045,'e4ad90',7,4)
    for x,y,s in [(-16.02,-11.74,.96),(-12.90,-9.69,1.06),(-10.94,-12.02,.87),(1.54,-13.41,.80),(15.79,-11.21,1.04)]:
        tree(m,x,y,s,1)
    palm(m,-14.46,-13.08,.85); palm(m,11.02,-11.94,.68)
    bed(m,-13.51,-10.74,2.18,1.13)
    # Fountain, entry promenade, radial planted beds.
    m.cylinder(0,-.08,.207,2.29,.034,road,48)
    m.cylinder(0,-.08,.241,1.82,.104,curb,48)
    m.cylinder(0,-.08,.345,1.61,.034,'c9c19f',48)
    m.cylinder(0,-.08,.38,1.28,.13,CREAM,36)
    m.cylinder(0,-.08,.509,1.13,.018,'71b9ab',36)
    m.cylinder(0,-.08,.527,.57,.17,'c2bb99',16)
    m.frustum(0,-.08,.69,.30,.18,.72,'d9ceb0',8,pi/8)
    m.frustum(0,-.08,1.36,.44,.18,.14,CREAM,14)
    m.frustum(0,-.08,1.48,.26,.06,.55,'cec79e',8,pi/8)
    m.ball(0,-.08,2.08,.13,.13,.19,BRASS)
    for i in range(4):
        a=(i+.5)*pi/2
        for j in range(5):
            f=(j+1)/6; dist=.43+f*.54; x=dist*cos(a); y=-.08+dist*sin(a); z=.54+.30*sin(pi*f)
            m.ball(x,y,z,.039,.039,.043,'a5d8c9',6,3)
    m.rounded(0,4.01,.247,1.19,4.28,.13,.024,'e4d1aa')
    m.rounded(0,3.92,.248,7.61,.85,.2,.024,'e4d1aa')
    m.rounded(0,3.91,.272,2.06,1.70,.32,.05,'e7d8b5')
    for x in (-2.48,2.48):
        for y in (2.56,5.20):
            bed(m,x,y,2.66,.76)
    for x in (-1.45,1.45):
        bench(m,x,3.47); bench(m,x,4.36,pi)
    for x in (-4.11,4.05):
        for y in (-1.54,1.63): lamp(m,x,y,0 if x<0 else pi)
    for x in (-13.46,-7.01,7.04,13.37):
        for y in (-1.35,1.42): lamp(m,x,y,pi/2 if y<0 else -pi/2)
    for x in (-12.19,-8.1,8.11,12.04):
        bed(m,x,-1.35,1.53,.49)
    for x in (-4.15,3.90): bed(m,x,-3.94,.70,2.18)
    # Terraced rice plots. Parallel golden furrows wrap each tiny paddy.
    for i,(x,y,w,d) in enumerate([(-15.82,2.89,1.95,3.72),(-15.91,-2.52,1.78,3.57),(8.20,-13.24,4.86,1.35),(13.53,-13.1,4.68,1.54)]):
        m.rounded(x,y,.19,w,d,.21,.115,'b09d63')
        m.rounded(x,y,.304,w-.12,d-.13,.18,.055,['a4b96b','abb868'][i%2])
        if w>d:
            for k in range(4):
                m.box(x,y-d/2+.23+k*.245,.362,w-.37,.064,.040,'c5c678')
        else:
            for k in range(5):
                m.box(x-w/2+.25+k*.31,y,.362,.076,d-.33,.050,'ced080')
    # Irregular blue-green irrigation canal, a stone-set embankment and ripple accents.
    points=[(-16.75,6.45),(-15.62,7.37),(-13.87,7.89),(-11.43,8.0),(-9.12,7.99),(-6.37,8.01),(-3.70,8.14),(-1,8.20),(1.55,8.08),(3.94,7.96),(6.23,8.04),(8.5,8.24),(10.8,8.40),(13.23,8.09),(15.28,7.24),(16.35,5.41),(16.27,3.77),(16.13,1.62),(16.49,-.15),(16.88,-2.05)]
    for i in range(len(points)-1):
        x,y=points[i]; nx,ny=points[i+1]; length=sqrt((nx-x)**2+(ny-y)**2); dx=-(ny-y)/length; dy=(nx-x)/length
        for width,z,col in [(1.04,.198,'c3ba91'),(.86,.212,'7eab98'),(.72,.222,'78b7a8')]:
            m.face([(x+dx*width,y+dy*width,z),(x-dx*width,y-dy*width,z),(nx-dx*width,ny-dy*width,z),(nx+dx*width,ny+dy*width,z)],col)
            m.cylinder(nx,ny,z-.001,width,.003,col,20)
        for j in range(2):
            t=.34+.40*j; xx=x+(nx-x)*t; yy=y+(ny-y)*t; off=(-.44+.71*j)
            m.rod((xx+dx*off,yy+dy*off,.235),(xx+.26+dx*off,yy+dy*off,.235),.018,'a6cfb9',5)
        if i%2==0:
            for j in range(3):
                t=(j+1)/4; xx=x+(nx-x)*t-dx*.90; yy=y+(ny-y)*t-dy*.90
                m.ball(xx,yy,.278,.16,.13,.085,'b8b396',7,4)
    for x,y in [(-5.73,8.05),(5.72,8.00)]: bridge(m,x,y)
    # Neighbourhood behind the services and a roadside market.
    for i,(x,y,s,angle) in enumerate([(-12,-8.26,.77,.05),(-9.96,-8.37,.81,-.11),(-7.85,-8.27,.77,.04),(-4.7,-8.25,.72,-.10),(-2.83,-8.31,.76,.12),(-.87,-8.24,.73,-.04),(1.25,-8.32,.75,-.09),(-15.87,-6.77,.80,-.11),(-16.11,-4.99,.70,.10),(15.43,-6.58,.67,-.07),(15.50,-4.75,.72,.12)]):
        hut(m,x,y-4.82 if -13<x<2 else y,s,angle,['d7bb88','e9c894','d0ae83','d7cba0'][i%4],i%3==0)
    # Grove, entrance shade trees, and clusters beyond the cross streets.
    trees=[(-16.42,-8.25,1.02),(-13.94,-8.1,.94),(-5.53,-13.24,.98),(2.20,-11.83,.78),(13.61,-8.12,1.22),(16.03,-8.11,.96),(-16.51,-.76,1.0),(-15.7,5.44,.99),(-13.23,5.58,.92),(-6.84,5.40,.91),(-13.17,-5.75,.97),(-6.99,-5.7,.88),(13.1,-5.68,1.06),(6.82,-5.80,.96),(13.00,5.36,.94),(7.03,5.37,.87),(-4.04,-5.81,1.14),(4.06,-5.93,.96),(-3.79,5.46,1.06),(3.87,5.40,.98),(15.57,5.39,.94),(14.9,-2.59,.93),(16.6,-3.78,1.13),(-14.89,7.83,.72),(12.80,8.94,.70)]
    for i,(x,y,s) in enumerate(trees): tree(m,x,y,s,i)
    for x,y,s in [(-15.23,-8.22,1.03),(-6.98,-1.64,.98),(6.96,1.38,1.0),(13.21,-1.65,1.07),(-4.08,2.54,1.10),(3.97,2.62,.95),(14.46,7.65,.91),(16.39,-6.21,.89),(-16.22,6.19,.95)]: palm(m,x,y,s)
    for i,(x,y) in enumerate([(-16.24,8.12),(-13.73,8.91),(-11.5,9.04),(-8.76,8.99),(-3.88,8.99),(-1.28,9.04),(2.07,8.99),(7.66,9.05),(11.23,9.0),(16.68,5.39),(15.67,.15),(-2.91,-12.67),(15.7,-3.49)]):
        for j in range(2): shrub(m,x+j*.43,y+.13*sin(j*2.1),.78+i%3*.11)
