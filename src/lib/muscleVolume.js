// Orthographic solid model. Each cross-section is [height, x, z, half-width, half-depth].
// Smoothly loft the ellipses, then intersect parallel viewing rays with each slice.
const shapes=[]
function add(group,sections,mirror=true){
  for(const sign of mirror?[1,-1]:[1]){
    shapes.push({group,sections:sections.map(([y,x,z,w,d])=>[y,sign*x,z,w,d])})
  }
}
add(null,[[2,0,-1,.1,.1],[4,0,-1,7,8],[10,0,0,11,12],[19,0,0,10,12],[26,0,2,8,10],[31,0,6,4,6],[32,0,7,.1,.1]],false)
add(null,[[19,0,-1,7,7],[34,0,-1,7,8],[42,0,-1,21,9],[50,0,0,26,11],[64,0,0,23,11],[80,0,0,19,10],[96,0,0,16,10],[112,0,0,20,13],[124,0,0,18,10],[134,0,0,4,5]],false)
add(null,[[13,10,0,.2,.3],[16,10,0,1.8,2.4],[21,10,0,.6,1]])
add('back',[[30,5,-5,1,1],[39,9,-7,8,5],[45,13,-8,13,6],[54,13,-7,14,9],[66,12,-7,13,8],[78,11,-7,10,6],[93,13,-6,3,3]])
add('back',[[34,4,-7,.5,1],[44,7,-11,7,4],[54,6,-14,6,4],[73,2,-12,1,1]])
add('lowerback',[[72,5,-8,3,3],[84,6,-8,6,5],[99,8,-7,8,6],[111,7,-8,7,5],[118,5,-7,2,2]])
add('obliques',[[63,18,4,4,5],[73,16,4,6,8],[87,14,3,4,8],[98,14,3,4,8],[110,15,2,5,8],[119,12,4,2,4]])
add('chest',[[43,14,8,3,2],[46,13,9,10,4],[51,12,10,11.9,6],[60,12,10,11.95,7],[66,11,11,10.9,5],[69,10,12,6,2],[70,10,12,.2,.1]])
for(const [y,x,z,h] of [[68,5.5,12,10],[78,5.4,11,10],[88,5.2,10,10],[98,4.9,10,16]]){
  add('abs',[[y,x,z,3.8,1],[y+2,x,z,x-.35,3],[y+h*.64,x,z,x-.4,3.8],[y+h,x,z,3.7,1]])
}
add('glutes',[[104,10,-6,3,3],[111,11,-7,9,7],[122,11,-7,11,10],[131,11,-6,10,9],[138,11,-5,6,4]])
add(null,[[45,27,0,5,5],[55,29,0,9,9],[67,33,0,7,7],[85,39,-1,4,4],[96,43,0,5,5],[119,51,3,3,4]])
add('shoulders',[[41,25,0,2,2],[44,27,0,8,8],[52,30,0,10,11],[61,33,0,7.5,8],[69,37,0,2,4]])
add('biceps',[[53,29,4,3,2],[63,32,4,6,5],[72,34,4,6,6],[82,38,3,3,3],[87,39,2,1,1]])
add('triceps',[[53,29,-4,4,3],[63,32,-4,7,6],[73,35,-4,6,5],[85,39,-3,3,3]])
add('forearms',[[81,38,0,4,4],[89,41,0,6.5,7],[98,45,1,6,6],[112,50,3,4,4],[120,52,4,3,3]])
add(null,[[117,51,4,3,3],[125,54,4,4,5],[134,56,4,3,4],[140,58,4,1,2]])
add(null,[[122,52,6,1,1],[126,51,8,2,2],[132,50,9,.6,1]])
add(null,[[110,11,0,9,10],[132,12,0,11,12],[151,13,0,8,9],[174,14,0,6,7],[182,14,0,5.7,6],[195,14,-1,6,7],[226,14,-1,4,5],[236,14,0,4,5]])
add('quads',[[111,16,4,2,3],[124,13,4,10,9],[139,13,4,11,10],[154,14,4,9,9],[167,14,4,6,5],[173,14,4,4,3],[176,14,4,1,1]])
add('quads',[[119,12,9,1,1],[137,13,10,5,5],[152,14,10,4,4],[169,14,8,1,1]])
add('quads',[[143,9,6,3,2],[160,9,6,4,5],[171,10,5,2,3]])
add('hamstrings',[[123,12,-4,9,7],[139,13,-5,11,9],[151,13,-5,10,8],[167,14,-4,6,5],[178,14,-4,2,1]])
add('calves',[[178,14,-3,2,1],[190,14,-4,8,7],[200,14,-4,8,8],[214,14,-3,5,5],[228,14,-3,2,2]])
add('calves',[[181,17,2,1,1],[195,17,2,4.5,4],[207,16,2,3,3],[226,15,2,1,2]])
add(null,[[229,14,0,3,4],[236,14,2,5,8],[242,15,6,6,13],[247,15,6,6,13],[249,15,6,4,10]])

export const width=304, height=512
function sample(sections,y){
  const i=sections.findIndex(s=>s[0]>y)
  if(i<=0)return null
  const a=sections[i-1],b=sections[i],prev=sections[i-2]||a,next=sections[i+1]||b
  const h=b[0]-a[0],t=(y-a[0])/h
  return [1,2,3,4].map(k=>{
    const u=h*(b[k]-prev[k])/(b[0]-prev[0]),v=h*(next[k]-a[k])/(next[0]-a[0])
    return a[k]+t*(u+t*(3*(b[k]-a[k])-2*u-v+t*(2*(a[k]-b[k])+u+v)))
  })
}
export function createVolume(){
  const lines=Array.from({length:height},(_,y)=>shapes.flatMap(({sections},i)=>{
    const row=sample(sections,y/2)
    return row?[[i+1,...row]]:[]
  }))
  const depth=new Float32Array(width*height), ids=new Uint8Array(depth.length)
  function draw(angle,pixels,colors,selected){
    depth.fill(-Infinity)
    ids.fill(0)
    pixels.fill(0)
    const c=Math.cos(angle),s=Math.sin(angle)
    lines.forEach((line,y)=>{
      for(const [id,x,z,w,d] of line){
        const center=width/2+2*(x*c+z*s),front=2*(z*c-x*s)
        const radius=2*Math.hypot(w*c,d*s),slope=4*c*s*(d*d-w*w)/(radius*radius)
        for(let j=Math.ceil(center-radius);j<=center+radius;j++){
          const dx=j-center
          const v=front+dx*slope+4*w*d/radius*Math.sqrt(Math.max(0,1-(dx/radius)**2))
          const i=y*width+j
          if(v>depth[i]){depth[i]=v;ids[i]=id}
        }
      }
    })
    for(let i=0;i<depth.length;i++){
      if(!ids[i])continue
      const group=shapes[ids[i]-1].group
      const active=selected&&selected===group
      const color=colors[group]||colors.base
      const z=depth[i]
      const dx=depth[i+1]-z,dy=depth[i+width]-z
      const light=(.43*dx+.54*dy+.72)/Math.hypot(1,dx,dy)
      const edge=ids[i]!==ids[i+1]||ids[i]!==ids[i+width]
      const shade=(edge?.72:1)*(.64+.46*Math.max(0,light||0))*(selected&&!active?.69:1)
      for(let k=0;k<3;k++)pixels[i*4+k]=active&&edge?255:color[k]*shade+(active?18:0)
      pixels[i*4+3]=255
    }
  }
  return {draw,hit:(x,y)=>shapes[ids[Math.floor(y)*width+Math.floor(x)]-1]?.group}
}
