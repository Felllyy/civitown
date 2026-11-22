"""Small architectural mesh workshop. Coordinates are east, south, and elevation."""
from math import cos, sin, pi, sqrt
import random
import bpy
from mathutils import Vector
from functools import lru_cache

rng = random.Random(2717)

@lru_cache(maxsize=None)
def linear(color):
    values = [int(color[i:i + 2],16) / 255 for i in (0,2,4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values) + (1,)

class Mesh:
    def __init__(self, name):
        self.name = name
        self.v, self.f, self.c = [], [], []
        self.origin = (0,0,0)
        self.turn = 0
        self.scale = 1

    def face(self, points, color):
        x,y,z = self.origin
        ca,sa = cos(self.turn),sin(self.turn)
        start = len(self.v)
        for a,b,h in points:
            self.v.append((x+(a*ca-b*sa)*self.scale,-y-(a*sa+b*ca)*self.scale,z+h*self.scale))
        self.f.append(tuple(range(start+len(points)-1,start-1,-1)))
        self.c.extend([linear(color)]*len(points))

    def box(self,x,y,z,w,d,h,color):
        q=[(x-w/2,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)]
        self.prism(q,z,z+h,color)

    def prism(self,q,bottom,top,color):
        self.face([(a,b,bottom) for a,b in reversed(q)],color)
        self.face([(a,b,top) for a,b in q],color)
        for i,(a,b) in enumerate(q):
            c,d=q[(i+1)%len(q)]
            self.face([(a,b,bottom),(c,d,bottom),(c,d,top),(a,b,top)],color)

    def rounded(self,x,y,z,w,d,r,h,color):
        r=min(r,w/2,d/2)
        outline=[]
        for cx,cy,angle in [(x+w/2-r,y+d/2-r,0),(x-w/2+r,y+d/2-r,90),(x-w/2+r,y-d/2+r,180),(x+w/2-r,y-d/2+r,270)]:
            for j in range(5):
                t=(angle+j*22.5)*pi/180
                outline.append((cx+r*cos(t),cy+r*sin(t)))
        self.prism(outline,z,z+h,color)

    def cylinder(self,x,y,z,rad,height,color,n=12,top=None):
        self.frustum(x,y,z,rad,rad if top is None else top,height,color,n)

    def frustum(self,x,y,z,r1,r2,h,color,n=12,shift=0):
        rings=[[(x+rad*cos(shift+2*pi*i/n),y+rad*sin(shift+2*pi*i/n),alt) for i in range(n)] for rad,alt in ((r1,z),(r2,z+h))]
        if r1 > 0: self.face(rings[0][::-1],color)
        if r2 > 0: self.face(rings[1],color)
        for i in range(n):
            j=(i+1)%n
            self.face([rings[0][i],rings[0][j],rings[1][j],rings[1][i]],color)

    def ball(self,x,y,z,rx,ry,rz,color,n=10,rings=6):
        rows=[]
        for j in range(1,rings):
            lat=-pi/2+j*pi/rings
            rows.append([(x+rx*cos(lat)*cos(2*pi*i/n+(j%2)*pi/n*.4),y+ry*cos(lat)*sin(2*pi*i/n+(j%2)*pi/n*.4),z+rz*sin(lat)) for i in range(n)])
        for i in range(n):
            k=(i+1)%n
            self.face([(x,y,z-rz),rows[0][k],rows[0][i]],color)
            for j in range(len(rows)-1):
                self.face([rows[j][i],rows[j][k],rows[j+1][k]],color)
                self.face([rows[j][i],rows[j+1][k],rows[j+1][i]],color)
            self.face([rows[-1][i],rows[-1][k],(x,y,z+rz)],color)

    def rod(self,a,b,r,color,n=7,r2=None):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        if axis.length < .5: return
        u=axis.cross(Vector((1,0,0)) if abs(axis.x)<.8 else Vector((0,1,0))).normalized()
        v=axis.cross(u).normalized()
        rows=[]
        for p,radius in [(a,r),(b,r if r2 is None else r2)]:
            rows.append([tuple(p+radius*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for i in range(n)])
        self.face(rows[0][::-1],color)
        self.face(rows[1],color)
        for i in range(n):
            j=(i+1)%n
            self.face([rows[0][i],rows[0][j],rows[1][j],rows[1][i]],color)

    def text(self,word,x,y,z,size,color):
        curve=bpy.data.curves.new('lettering','FONT')
        curve.body=word; curve.align_x='CENTER'; curve.align_y='CENTER'; curve.size=size; curve.resolution_u=2
        obj=bpy.data.objects.new('lettering',curve)
        bpy.context.collection.objects.link(obj)
        deps=bpy.context.evaluated_depsgraph_get()
        actual=obj.evaluated_get(deps)
        mesh=actual.to_mesh()
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            p=[mesh.vertices[i].co for i in tri.vertices]
            self.face([(x+t.x,y,z+t.y) for t in reversed(p)],color)
        actual.to_mesh_clear(); bpy.data.objects.remove(obj,do_unlink=True); bpy.data.curves.remove(curve)

    def finish(self,mat):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.update()
        colors=mesh.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='POINT')
        colors.data.foreach_set('color',[v for c in self.c for v in c])
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat)
        return obj

CREAM='eee1bb'; WHITE='f4efda'; STONE='cebf9e'; DARK='65483b'; TEAL='34756f'; GLASS='567f80'
TILE='c76e48'; TILE_EDGE='df865b'; DARK_TILE='92533d'; LEAF='68964f'; BRASS='dba855'

def hip(m,x,y,z,w,d,topw,topd,h,color=TILE,edge=TILE_EDGE,ribs=True):
    rings = [[(x+a*width/2,y+b*depth/2,alt) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]] for width,depth,alt in [(w,d,z),(topw,max(topd,.035),z+h)]]
    m.box(x,y,z-.10,w,d,.13,DARK if color==TILE else '476656')
    for i in range(4):
        j=(i+1)%4
        m.face([rings[0][i],rings[0][j],rings[1][j],rings[1][i]],color)
        m.rod(rings[0][i],rings[1][i],.048,edge,n=6)
        if ribs:
            a,b=Vector(rings[0][i]),Vector(rings[0][j])
            c,dst=Vector(rings[1][i]),Vector(rings[1][j])
            rows=max(2,int((a-c).length/.24))
            for k in range(1,rows):
                f=k/rows
                m.rod(a.lerp(c,f),b.lerp(dst,f),.016,edge,5)
    m.face(rings[1],color)
    m.box(x,y,z+h,max(topw,.12),max(topd,.12),.07,edge)

def gable(m,x,y,z,w,d,h,color=TILE,edge=TILE_EDGE):
    # Ridge runs front-to-back. Cut bargeboards read clearly on the front elevation.
    for s in (-1,1):
        p=[(x+s*w/2,y-d/2,z),(x+s*w/2,y+d/2,z),(x,y+d/2,z+h),(x,y-d/2,z+h)]
        m.face(p if s==1 else p[::-1],color)
        for i in range(1,max(3,int(w*2))):
            a=i/max(3,int(w*2))
            m.rod((x+s*w/2*(1-a),y-d/2,z+a*h),(x+s*w/2*(1-a),y+d/2,z+a*h),.018,edge,5)
        for yy in (y-d/2,y+d/2):
            m.rod((x+s*w/2,yy,z),(x,yy,z+h),.065,edge,7)
    for yy in (y-d/2+.05,y+d/2-.05):
        m.face([(x-w/2,yy,z),(x+w/2,yy,z),(x,yy,z+h)],CREAM)
    m.rod((x,y-d/2-.04,z+h),(x,y+d/2+.04,z+h),.09,edge,8)

def glazing(m,x,y,z,w,d,h,frame='f3e7cd',glass=GLASS,bays=5):
    m.box(x,y,z,w,d,h,glass)
    for s in (-1,1):
        for i in range(bays+1):
            m.box(x-w/2+w*i/bays,y+s*(d/2+.015),z,.074,.075,h,frame)
        for i in range(max(2,round(d/.73))+1):
            n=max(2,round(d/.73)); m.box(x+s*w/2,y-d/2+d*i/n,z,.075,.076,h,frame)
    for offset in (0,h*.7,h):
        m.box(x,y,z+offset,w+.10,d+.10,.075,frame)

def stairs(m,x,y,z,w,count=3):
    for i in range(count):
        m.box(x,y+(count-1-i)*.18,z,w,.21,.07*(i+1),STONE if i%2 else 'e6d7b5')
