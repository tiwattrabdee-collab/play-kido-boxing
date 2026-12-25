// One Euro filter (Casiez, Roussel, Vogel 2012): heavy smoothing when still, light smoothing when fast.
export class OneEuro{constructor(min=1.4,beta=.6,dc=1){this.min=min;this.beta=beta;this.dc=dc;this.reset()}
  reset(){this.t=null;this.dx=0;this.x=0}
  a(f,dt){let r=2*Math.PI*f*dt;return r/(r+1)}
  next(x,t){if(this.t===null||t-this.t>.5){this.t=t;this.x=x;this.dx=0;return x}let dt=Math.max(.001,t-this.t);this.t=t;let d=(x-this.x)/dt;this.dx+=this.a(this.dc,dt)*(d-this.dx);this.x+=this.a(this.min+this.beta*Math.abs(this.dx),dt)*(x-this.x);return this.x}}
