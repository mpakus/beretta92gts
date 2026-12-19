#include <math.h>
#include <stdint.h>
#include <stddef.h>
/* exact signed distance of even-odd polygon set on a regular grid.
   segs: n x 4 floats (ax,ay,bx,by). out: ny*nx floats (row-major, y major). negative inside. */
void sdf_grid(const float *segs, int n, float x0, float y0, float res, int nx, int ny, float *out){
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<ny;j++){
    float py=y0+j*res;
    for(int i=0;i<nx;i++){
      float px=x0+i*res, best=1e30f; int inside=0;
      for(int k=0;k<n;k++){
        const float *s=segs+4*k; float ax=s[0],ay=s[1],bx=s[2],by=s[3];
        float ex=bx-ax,ey=by-ay,wx=px-ax,wy=py-ay;
        float l2=ex*ex+ey*ey; float t=l2>0?(wx*ex+wy*ey)/l2:0; t=t<0?0:(t>1?1:t);
        float dx=wx-ex*t,dy=wy-ey*t,d=dx*dx+dy*dy; if(d<best)best=d;
        if(((ay>py)!=(by>py)) && (px < ax+(py-ay)*ex/ey)) inside=!inside;
      }
      float d=sqrtf(best); out[(size_t)j*nx+i]=inside?-d:d;
    }
  }
}
