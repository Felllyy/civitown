"""Rebuild original village with: blender -b --factory-startup -P components/world/model/build.py"""
import os, sys, json, shutil, subprocess, tempfile
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE)
from geometry import *
from architecture import BUILDERS,SITES
from landscape import landscape
from bpy_extras.object_utils import world_to_camera_view

DEST=os.path.abspath(os.path.join(HERE,'../../../public/world'))
os.makedirs(DEST,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
scene=bpy.context.scene
mat=bpy.data.materials.new('Pigmen miniatur'); mat.use_nodes=True
nodes=mat.node_tree.nodes
attribute=nodes.new('ShaderNodeVertexColor'); attribute.layer_name='COLOR_0'
bsdf=nodes.get('Principled BSDF')
mat.node_tree.links.new(attribute.outputs['Color'],bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=.89
bsdf.inputs['Specular IOR Level'].default_value=.19
mat.use_backface_culling=False
m=Mesh('Landscape'); landscape(m); land=m.finish(mat)
buildings={}
for key,fn in BUILDERS.items():
    m=Mesh(key); fn(m); obj=m.finish(mat)
    x,y=SITES[key]; obj.location=(x,-y,0); buildings[key]=obj

def person(m,color,hair,bag=False):
    for k in (-1,1):
        m.rod((k*.059,0,.049),(k*.054,0,.25),.041,'50594d',7)
        m.ball(k*.059,.024,.041,.050,.070,.041,'665c47',7,4)
        m.rod((k*.104,0,.385),(k*.127,.034,.229),.031,color,7)
    m.frustum(0,0,.19,.102,.110,.215,color,9)
    m.ball(0,0,.438,.084,.078,.095,'c9986f',9,6)
    m.ball(0,-.018,.489,.085,.077,.062,hair,8,5)
    if bag: m.box(.106,0,.19,.06,.11,.098,'a57544')

walks=[(-2.06,-1.55),(-8.34,1.31),(7.86,-1.34),(2.46,3.95),(-4.74,-4.11),(11.18,1.44),(4.39,4.15),(-11.8,5.66),(-1.03,-1.74),(6.69,-3.40),(-7.63,5.63),(-.91,3.76)]
for i,(x,y) in enumerate(walks):
    m=Mesh(f'Citizen{i:02}'); person(m,['ae6447','4d8076','d6ab5f','6987a1','dda57a','e2d7ab'][i%6],['493f33','6e5744','47463d'][i%3],i%3==0)
    obj=m.finish(mat); obj.location=(x,-y,.28); obj.rotation_euler.z=i*1.35

def wagon(m,color,van=False):
    m.rounded(0,0,.14,.56,1.17,.105,.23,color)
    m.rounded(0,-.05,.37,.46,.72 if van else .65,.08,.20,'597976')
    m.rounded(0,-.09,.55,.46,.67 if van else .48,.065,.064,color if not van else CREAM)
    for side in (-1,1):
        m.box(side*.228,-.09,.37,.032,.034,.18,color)
        for y in (-.36,.36):
            m.rod((side*.245,y,.15),(side*.314,y,.15),.112,'464e49',10)
            m.rod((side*.314,y,.15),(side*.32,y,.15),.056,'c6c1a8',8)
        for y,col in [(.581,'f0deb0'),(-.581,'b65848')]: m.box(side*.17,y,.24,.12,.023,.055,col)
    m.box(0,.595,.17,.33,.035,.06,'bebaa1')

for i,(x,y,angle) in enumerate([(-9.2,.30,-pi/2),(5.38,-3.2,0),(10.1,6.75,-pi/2),(-10.3,-7.33,pi/2)]):
    m=Mesh(f'Vehicle{i:02}'); wagon(m,['d99854','69a2a2','d8d7bc','ba705e'][i],i==1)
    obj=m.finish(mat); obj.location=(x,-y,.25); obj.rotation_euler.z=angle
# Small clumps of tall tropical grass respond to the breeze.
for i,(x,y) in enumerate([(-14.1,8.92),(7.71,8.97),(15.17,2.23),(-2.5,8.99),(12.90,7.30)]):
    m=Mesh(f'Reeds{i:02}')
    for k in range(12):
        a=k*2.4; r=.05+.11*(k%3); h=.23+.065*(k%4)
        p=(r*cos(a),r*sin(a),0); q=(p[0]+.046*cos(a),p[1]+.046*sin(a),h*.56); t=(p[0]+.16*cos(a),p[1]+.16*sin(a),h)
        for s in (-1,1):
            m.face([p,(q[0]-.032*s*sin(a),q[1]+.032*s*cos(a),q[2]),t],['729153','8da064'][k%2])
    obj=m.finish(mat); obj.location=(x,-y,.23)
bpy.context.view_layer.update()
# Preserve selectable names and runtime animation nodes when packing the vertex-coloured scene.
with tempfile.TemporaryDirectory() as scratch:
    raw = os.path.join(scratch, 'original.glb')
    packed = os.path.join(scratch, 'village.glb')
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', export_animations=False,
                              export_tangents=False, export_cameras=False, export_lights=False,
                              export_texcoords=False)
    packer = shutil.which('gltfpack')
    command = [packer] if packer else ['npx', '--yes', '--package=gltfpack@1.3.0', '--', 'gltfpack']
    subprocess.run(command + ['-i', raw, '-o', packed, '-kn', '-cc', '-ce', 'ext'], check=True)
    shutil.move(packed, os.path.join(DEST, 'village.glb'))
# Production poster, derived from the exact same geometry as the live WebGL scene.
scene.render.engine='CYCLES'; scene.cycles.samples=14; scene.cycles.use_denoising=True; scene.cycles.max_bounces=4
scene.render.film_transparent=True
scene.world.color=(.72,.72,.72); scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.83,.90,.82,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.64
scene.view_settings.view_transform='AgX'; scene.view_settings.look='AgX - Medium High Contrast'; scene.view_settings.exposure=.18
bpy.ops.object.light_add(type='AREA',location=(-14,10,27))
light=bpy.context.object; light.data.energy=13800; light.data.shape='DISK'; light.data.size=8.0; light.data.color=(1,.86,.65)
light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
camera=bpy.context.object; camera.data.type='ORTHO'; scene.camera=camera
scene.render.image_settings.file_format='WEBP'; scene.render.image_settings.color_mode='RGBA'; scene.render.image_settings.quality=88
scene.render.resolution_percentage=100
def setcamera(target,vector,scale,w,h):
    camera.location=Vector(target)+Vector(vector)
    camera.rotation_euler=(-Vector(vector)).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=scale
    scene.render.resolution_x=w; scene.render.resolution_y=h; bpy.context.view_layer.update()

def render(name):
    scene.render.filepath=os.path.join(DEST,name+'.webp'); bpy.ops.render.render(write_still=True)

# The shadow catcher lets the host application's map paper show through the rendered background.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.935))
floor=bpy.context.object; floor.is_shadow_catcher=True
labels={'perizinan':(-10,-3.65,4.3),'umkm':(-9.95,3.90,3.65),'pangan':(9.70,-3.85,3.85),'halal':(9.75,3.9,4.95),'informasi':(0,-4.1,5.72),
        'bangunan':(-6.5,-10.35,4.65),'lingkungan':(6.15,-10.35,3.7)}
pins={}
frames=[('overview',(12,-31,23),45.8,1440,748),('compact',(24,-23,26),42.8,892,754)]
for name,vector,scale,w,h in frames:
    setcamera((0,2.5,.90),vector,scale,w,h)
    pins[name]={}
    for key,(x,y,z) in labels.items():
        c=world_to_camera_view(scene,camera,Vector((x,-y,z)))
        pins[name][key]=[round(c.x,5),round(1-c.y,5)]
with open(os.path.join(HERE,'../poster-pins.json'),'w') as f: json.dump(pins,f,indent=2)
for name,vector,scale,w,h in frames:
    setcamera((0,2.5,.90),vector,scale,w,h)
    render(name)
scene.cycles.samples=12
for obj in scene.objects:
    if obj.type=='MESH' and obj!=floor: obj.hide_render=True
floor.hide_render=True
for key, obj in buildings.items():
    obj.hide_render = False
    x, z = SITES[key]
    setcamera((x, -z, 1.8), (6, -11, 6.89), 9, 420, 300)

    # Fit the actual silhouette in camera space, including towers, eaves and entry steps.
    view = camera.matrix_world.inverted() @ obj.matrix_world
    points = [view @ vertex.co for vertex in obj.data.vertices]
    left, right = min(point.x for point in points), max(point.x for point in points)
    bottom, top = min(point.y for point in points), max(point.y for point in points)
    offset = Vector(((left + right) / 2, (bottom + top) / 2, 0))
    camera.location += camera.matrix_world.to_quaternion() @ offset
    camera.data.ortho_scale = 1.13 * max(right - left, (top - bottom) * 420 / 300)
    bpy.context.view_layer.update()
    render(key)
    obj.hide_render = True
