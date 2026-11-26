from geometry import *

SITES = {'perizinan':(-10.0,-3.65),'umkm':(-9.95,3.9),'pangan':(9.7,-3.85),'halal':(9.75,3.9),'informasi':(0,-4.1),
         'bangunan':(-6.5,-10.35),'lingkungan':(6.15,-10.35)}

def flag(m,x,y,z,h=3.8):
    m.cylinder(x,y,z,.055,h,'f4f0d7',8)
    m.ball(x,y,z+h,.09,.09,.12,BRASS)
    for offset,col in [(0,'f4ebd9'),(.23,'ce4936')]:
        for i in range(5):
            a=i/5; b=(i+1)/5
            m.face([(x+a*1.05,y+.16*sin(a*5),z+h-.53+offset+.12*a),(x+b*1.05,y+.16*sin(b*5),z+h-.53+offset+.12*b),(x+b*1.05,y+.16*sin(b*5),z+h-.30+offset+.12*b),(x+a*1.05,y+.16*sin(a*5),z+h-.30+offset+.12*a)],col)

def izin(m):
    m.rounded(0,0,.24,6.45,3.95,.16,.23,STONE)
    m.box(0,-.16,.47,5.97,3.23,.51,CREAM)
    glazing(m,0,-.16,.9,5.93,3.2,1.08,bays=9)
    m.box(0,-.15,1.95,6.17,3.38,.17,WHITE)
    glazing(m,-.36,-.3,2.12,5.36,2.95,.98,bays=9,glass='75939a')
    for s in (-1,1):
        for k in range(3):
            m.box(s*(2.65-k*.14),1.5,.62,.085,.18,2.47,'b08c64')
    m.box(-.36,-.30,3.11,5.67,3.17,.19,STONE)
    hip(m,-.36,-.30,3.37,5.96,3.55,3.75,.21,.74,TILE,TILE_EDGE)
    # Slatted entrance screen and offset white portal.
    for x in (-1.21,1.21):
        m.box(x,1.52,.46,.21,.86,2.02,WHITE)
    m.box(0,1.62,2.38,2.68,1.06,.27,WHITE)
    m.box(0,2.165,2.39,2.02,.06,.23,TEAL); m.text('DPMPTSP',0,2.204,2.51,.225,WHITE)
    stairs(m,0,2.11,.245,2.65)
    flag(m,2.8,1.87,.25,3.73)

def enterprise(m):
    m.rounded(0,0,.24,6.48,3.75,.17,.20,STONE)
    for i,(x,w,h) in enumerate([(-2.03,1.81,1.10),(0,2.10,1.32),(2.03,1.81,1.10)]):
        m.box(x,-.22,.45,w,2.9,1.57,['d89965','eed3a1','d39963'][i])
        glazing(m,x,-.17,.74,w-.23,2.83,.93,DARK,'537d77',3)
        m.box(x,1.29,1.65,w,.16,.39,DARK)
        m.text(['KOPI','SENTRA UKM','BATIK'][i],x,1.385,1.845,.19,CREAM)
        gable(m,x,-.22,2.03,w+.28,3.37,h)
        for k in range(-2,3):
            xx=x+(k*.14)
            m.box(xx,1.48,2.04,.063,.055,h*(1-abs(xx-x)/(w*.47))*.77,'8c6344')
        for n in range(7):
            col=['d27753','eacfa5'][(n+i)%2]
            xx=x-w/2+w*(n+.5)/7
            m.face([(xx-w/14,1.38,1.69),(xx+w/14,1.38,1.69),(xx+w/14,2.03,1.39),(xx-w/14,2.03,1.39)],col)
            m.box(xx,2.015,1.28,w/7,.05,.12,col)
        for xx in (x-w*.42,x+w*.42):
            m.cylinder(xx,1.97,.43,.048,.95,DARK,7)
        # Displays of produce on the sheltered veranda.
        m.box(x+.19,1.70,.43,.72,.36,.34,'a67c4e')
        for k in range(5):
            m.ball(x-.06+k*.12,1.68,.82,.085,.09,.082,['bb6f44','a8b65c','d5ac4d'][k%3],7,4)
    stairs(m,0,1.99,.24,2.0,2)

def safety(m):
    m.rounded(0,0,.24,5.98,3.9,.25,.18,STONE)
    m.rounded(0,-.12,.42,5.59,3.26,.20,1.7,'d5dfc4')
    glazing(m,.47,-.12,.86,4.53,3.29,.88,'e8ebd3','759a98',7)
    m.rounded(0,-.12,2.08,5.91,3.51,.20,.21,WHITE)
    # A raised clerestory to the west and a lower, green standing-seam wing.
    glazing(m,-1.49,-.20,2.32,2.12,2.96,.66,WHITE,TEAL,4)
    hip(m,-1.49,-.20,3.00,2.65,3.43,.40,1.60,.59,'597e70','81a08b')
    hip(m,1.16,-.24,2.37,3.54,3.28,1.15,.42,.54,'699087','92ab99')
    m.box(-1.49,1.56,.43,1.38,.27,2.57,'769889')
    m.box(-1.49,1.72,1.16,.86,.055,.80,CREAM)
    for j in range(3):
        m.rod((-1.69,1.77,1.32+j*.115),(-1.40,1.77,1.55+j*.115),.055,'6b9274',7)
    m.box(1.08,1.65,1.87,2.56,.75,.23,WHITE)
    m.box(1.08,2.04,1.91,2.22,.055,.17,TEAL)
    m.text('LAYANAN PANGAN',1.08,2.075,1.985,.135,WHITE)
    for x in (.04,2.14): m.cylinder(x,1.88,.42,.07,1.45,'779a88')
    stairs(m,1.07,1.98,.24,2.6,2)

def pavilion(m):
    m.cylinder(0,-.05,.24,2.38,.16,STONE,8,top=2.38)
    m.cylinder(0,-.05,.40,2.17,.18,WHITE,8)
    m.cylinder(0,-.05,.59,1.58,1.17,'decba1',8)
    for i in range(8):
        a=(i+.5)*pi/4
        x,y=1.60*cos(a),-.05+1.60*sin(a)
        m.cylinder(x,y,.64,.22,.90,'60867d',8)
    for i in range(8):
        a=(i+.5)*pi/4
        x,y=1.88*cos(a),-.05+1.88*sin(a)
        m.cylinder(x,y,.57,.13,1.38,WHITE,8)
        m.cylinder(x,y,.57,.19,.20,'d3b985',8)
        m.cylinder(x,y,1.77,.19,.18,'d3b985',8)
    # Finial, drum, verdigris cupola, and scalloped eaves.
    m.frustum(0,-.05,1.92,2.34,1.55,.58,'467f70',8,pi/8)
    m.cylinder(0,-.05,2.47,1.39,.38,CREAM,16)
    for i in range(16):
        a=i*2*pi/16
        m.cylinder(1.36*cos(a),-.05+1.36*sin(a),2.5,.082,.30,'6f9784',7)
    profile=[(2.84,1.46),(3.02,1.50),(3.30,1.42),(3.57,1.24),(3.86,.89),(4.15,.48),(4.43,.13)]
    for (h,r),(h2,r2) in zip(profile,profile[1:]):
        m.frustum(0,-.05,h,r,r2,h2-h,'448c7f',24)
        for i in range(12):
            a=i*2*pi/12
            m.rod((r*cos(a),-.05+r*sin(a),h),(r2*cos(a),-.05+r2*sin(a),h2),.025,'81a18a',5)
    m.cylinder(0,-.05,4.41,.105,.29,BRASS,10,top=.047)
    m.ball(0,-.05,4.70,.115,.115,.15,BRASS)
    m.rod((0,-.05,4.7),(0,-.05,4.95),.043,BRASS,6,r2=.004)
    stairs(m,0,2.00,.24,1.60)

def hall(m):
    m.rounded(0,0,.23,6.67,4.35,.27,.22,STONE)
    m.box(.02,-.18,.45,5.89,3.35,.38,CREAM)
    glazing(m,.02,-.2,.82,5.70,3.23,1.37,'b69a74','527d78',7)
    for x in (-2.43,-1.49,1.49,2.43):
        m.cylinder(x,1.64,.47,.14,1.79,CREAM,8)
        m.cylinder(x,1.64,.45,.20,.24,'b79d73',8)
    m.box(0,0,2.13,6.33,3.95,.22,DARK)
    hip(m,0,-.06,2.35,6.88,4.41,3.46,1.73,.91,'b85f40','d98252')
    m.box(0,-.06,3.27,3.38,1.62,.43,'a07c52')
    for x in [-1.42,-1.1,-.78,-.46,-.14,.18,.50,.82,1.14,1.46]:
        m.box(x,.765,3.34,.17,.055,.19,'4d6158')
    hip(m,0,-.06,3.72,3.95,2.18,1.73,.28,1.15,'c6744a','e29b61')
    m.rod((-1.06,-.06,4.87),(1.06,-.06,4.87),.097,'875639',8)
    for x in (-1.0,1.0):
        m.rod((x,-.06,4.87),(x*1.13,-.06,5.10),.09,'a9663e',7,r2=.016)
    # Main entrance sign and processional stair.
    m.box(0,1.99,1.91,2.77,.22,.39,DARK)
    m.text('BALAI INFORMASI',0,2.105,2.10,.205,CREAM)
    stairs(m,0,2.16,.24,3.04,3)
    # A masonry clock tower anchors the civic roofscape.
    x,y=2.64,-.81
    m.box(x,y,.44,1.04,1.12,3.52,'d4c59b')
    m.box(x,y,3.90,1.23,1.29,.16,WHITE)
    m.box(x,y,4.05,1.09,1.16,1.16,CREAM)
    for axis in (0,1):
        if axis==0:
            c=(x,y+.598,4.64); a=(x,y+.635,4.64)
            m.rod(c,a,.344,DARK,16); m.rod(a,(x,y+.650,4.64),.294,'f0dcaa',16)
            m.rod((x,y+.67,4.64),(x+.14,y+.67,4.70),.022,DARK); m.rod((x,y+.67,4.64),(x,y+.67,4.85),.021,DARK)
        else:
            m.rod((x+.55,y,4.64),(x+.57,y,4.64),.32,DARK,16); m.rod((x+.57,y,4.64),(x+.59,y,4.64),.27,'f0dcaa',16)
            m.rod((x+.605,y,4.64),(x+.605,y+.12,4.73),.023,DARK); m.rod((x+.605,y,4.64),(x+.605,y,4.82),.021,DARK)
    hip(m,x,y,5.24,1.46,1.53,.19,.19,.85,'627a69','a6a783')
    m.cylinder(x,y,6.10,.044,.32,BRASS,7,top=.01)

def planning_atelier(m):
    # Offset concrete terraces and an exposed ochre transfer truss distinguish the PBG studio.
    concrete = 'eddbb8'
    steel = 'ba7539'
    masonry = 'b16d4d'
    window = '456b77'
    m.rounded(0, 0, .24, 6.76, 4.02, .15, .22, STONE)
    m.box(-.24, -.18, .46, 5.75, 3.20, .32, concrete)
    glazing(m, -.24, -.18, .78, 5.71, 3.12, 1.08, 'a99578', window, 8)
    # Deep horizontal floor edges cast an undercut between the stepped volumes.
    m.box(-.13, -.07, 1.90, 6.57, 3.66, .20, concrete)
    m.box(-.30, -.06, 2.10, 5.69, 2.85, .25, masonry)
    glazing(m, -.31, -.14, 2.35, 5.52, 2.76, 1.01, 'b18e64', '65838a', 8)
    m.box(-.19, -.13, 3.37, 6.26, 3.28, .18, concrete)
    # The triangular lattice spans the front gallery and turns around the east corner.
    for z in (2.12, 3.34):
        m.box(-.26, 1.51, z, 5.96, .10, .09, steel)
        m.box(2.74, -.02, z, .10, 3.16, .09, steel)
    for i in range(6):
        x = -3.19 + i * .975
        m.rod((x, 1.51, 2.18), (x+.49, 1.51, 3.34), .059, steel, 6)
        m.rod((x+.49, 1.51, 3.34), (x+.975, 1.51, 2.18), .059, steel, 6)
    for i in range(4):
        y = -1.59+i*.78
        m.rod((2.75, y, 2.19), (2.75, y+.78, 3.34), .057, steel, 6)
    # Rear stair and raised roof monitor, with a cut-out glazed slot and cap.
    m.box(-1.62, -.56, 3.54, 2.58, 1.55, .70, masonry)
    m.box(-1.62, .234, 3.72, 2.12, .065, .33, window)
    for x in (-2.58,-2.10,-1.62,-1.14,-.66):
        m.box(x, .273, 3.72, .036, .047, .34, concrete)
    m.box(-1.62, -.50, 4.25, 2.87, 1.89, .15, concrete)
    # Terraced survey deck and roof parapet, leaving the outer slab visible.
    m.box(.92, -.29, 3.555, 2.11, 1.84, .034, 'c5b494')
    for x in (-.10, 1.95):
        m.box(x, -.29, 3.59, .10, 1.91, .20, concrete)
    for y in (-1.21, .65):
        m.box(.92, y, 3.59, 2.15, .10, .20, concrete)
    for y in (-.59, -.05, .44):
        m.box(.94, y, 3.60, 1.90, .025, .012, 'a08f73')
    # A broad beam frames the publicly accessible entrance below the upper volume.
    for x in (-2.37, 1.80):
        m.box(x, 1.62, .46, .18, .23, 1.43, masonry)
    m.box(-.16, 1.74, 1.64, 3.13, .32, .30, '3d5860')
    m.text('BALAI TATA RUANG', -.16, 1.909, 1.80, .19, WHITE)
    stairs(m, -.16, 1.89, .245, 3.20, 3)
    # A small planted ledge on the freestanding eastern wing.
    m.box(2.68, .79, .46, .64, 1.55, .31, concrete)
    for y in (.29, .76, 1.26):
        m.ball(2.68, y, .82, .22, .22, .24, '708965', 8, 4)


def conservatory(m):
    # A barrel-vault winter garden has curved glass bays, bamboo ribs, and an open entry porch.
    frame = 'c6a574'
    ridge = 'e3c592'
    green = '446e5c'
    panes = ['87b9ab','99c5b5','80ae9f','a6c8b1']
    m.rounded(0, 0, .24, 6.90, 3.98, .27, .20, STONE)
    m.rounded(-.20, -.10, .44, 5.87, 3.23, .15, .29, 'c3a97b')
    m.rounded(-.20, -.1, .73, 5.79, 3.16, .13, .30, green)
    # Arch cross-section faces east and west, giving the building a long greenhouse silhouette.
    x0, x1 = -2.96, 2.55
    cy, r, spring, rise = -.12, 1.51, 1.90, 1.54
    def arch(x, angle):
        return (x, cy+r*cos(angle), spring+rise*sin(angle))
    for side in (-1, 1):
        y = cy + side*r
        m.box((x0+x1)*.5, y, 1.03, x1-x0, .07, .87, '689687')
        m.box((x0+x1)*.5, y, 1.33, x1-x0, .089, .042, frame)
    for i in range(8):
        x=x0+(x1-x0)*i/7
        if i < 7:
            nx=x0+(x1-x0)*(i+1)/7
            for j in range(10):
                a=j*pi/10
                b=(j+1)*pi/10
                m.face([arch(x,a),arch(nx,a),arch(nx,b),arch(x,b)],panes[(i//2+j//3)%4])
        for j in range(10):
            m.rod(arch(x,j*pi/10),arch(x,(j+1)*pi/10),.055,frame if i not in (0,7) else ridge,7)
        for side in (-1,1):
            m.box(x,cy+side*r,1.01,.092,.10,.90,frame)
    for angle in (0, pi/5, pi*.4, pi*.5, pi*.6, pi*.8, pi):
        m.rod(arch(x0,angle),arch(x1,angle),.040,ridge,7)
    for x in (x0,x1):
        outer=[arch(x, j*pi/10) for j in range(11)]
        m.face(outer if x==x1 else outer[::-1], '76a797')
        m.box(x,cy,1.03,.07,3.05,.88,'6c9c8e')
        direction = .062 if x==x1 else -.062
        for j in range(5):
            m.rod((x+direction,cy,spring-.04),arch(x+direction,(j+1)*pi/6),.048,frame,6)
        m.rod((x+direction,cy-r,spring),(x+direction,cy+r,spring),.061,ridge,7)
    # Slatted timber verandah shelters the main entrance and label rail.
    m.box(-.40,1.52,.44,3.31,.79,.10,'ad8a61')
    m.box(-.40,1.43,.54,1.29,.13,1.12,'3f695c')
    for x in (-1.87,1.03):
        m.box(x,1.88,.54,.11,.12,1.40,frame)
    m.box(-.40,1.90,1.84,3.20,.20,.29,green)
    m.text('RUMAH LINGKUNGAN',-.40,2.012,1.98,.17,WHITE)
    for k in range(12):
        m.box(-1.87+k*.27,1.63,2.12,.13,.82,.071,ridge)
    stairs(m,-.4,2.02,.24,2.13,3)
    # Rain barrel at the eave and planted tropical propagation beds at the eastern end.
    m.cylinder(-2.80,1.54,.45,.34,.67,'829b89',14)
    m.cylinder(-2.80,1.54,1.12,.36,.08,'9ca892',14)
    m.rod((-2.80,1.44,1.16),(-2.80,1.44,1.96),.052,frame,7)
    m.box(2.92,-.03,.44,.67,2.65,.29,'aa8258')
    for i in range(5):
        y=-1.04+i*.49
        m.ball(2.91,y,.82,.21,.24,.27,'688c56',8,4)
        for side in (-1,1):
            m.rod((2.91,y,.82),(2.91+side*.17,y+.11,1.08),.045,'83a266',6,r2=.012)


BUILDERS={'perizinan':izin, 'umkm':enterprise, 'pangan':safety,
          'halal':pavilion, 'informasi':hall, 'bangunan':planning_atelier,
          'lingkungan':conservatory}
