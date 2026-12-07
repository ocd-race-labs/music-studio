// Key lock de la Cabina DJ: desplazador de tono por líneas de retardo (mismo código que el respaldo en la página).
class Shifter{
  constructor(sr){this.N=8192;this.W=Math.round(sr*.055);this.bL=new Float32Array(8192);this.bR=new Float32Array(8192);this.w=0;this.ph=0;this.p=1}
  process(iL,iR,oL,oR,n){const M=this.N-1,W=this.W,bL=this.bL,bR=this.bR,p=this.p;let w=this.w,ph=this.ph;
    if(Math.abs(p-1)<1e-4){for(let i=0;i<n;i++){bL[w]=iL[i];bR[w]=iR[i];w=(w+1)&M;oL[i]=iL[i];if(oR)oR[i]=iR[i]}this.w=w;return}
    const inc=(1-p)/W,PI=Math.PI;
    for(let i=0;i<n;i++){bL[w]=iL[i];bR[w]=iR[i];let q=ph+.5;if(q>=1)q-=1;
      const r1=w-ph*W-1,r2=w-q*W-1,a1=Math.floor(r1),f1=r1-a1,a2=Math.floor(r2),f2=r2-a2,g1=Math.sin(PI*ph),g2=Math.sin(PI*q);
      const x1=a1&M,y1=(a1+1)&M,x2=a2&M,y2=(a2+1)&M;
      oL[i]=(bL[x1]+(bL[y1]-bL[x1])*f1)*g1+(bL[x2]+(bL[y2]-bL[x2])*f2)*g2;
      if(oR)oR[i]=(bR[x1]+(bR[y1]-bR[x1])*f1)*g1+(bR[x2]+(bR[y2]-bR[x2])*f2)*g2;
      w=(w+1)&M;ph+=inc;if(ph>=1)ph-=1;else if(ph<0)ph+=1}
    this.w=w;this.ph=ph}
}
class KL extends AudioWorkletProcessor{constructor(o){super();this.s=new Shifter(sampleRate);if(o&&o.processorOptions&&o.processorOptions.p)this.s.p=o.processorOptions.p;this.port.onmessage=e=>{this.s.p=e.data}}
  process(i,o){const a=i[0],b=o[0];if(!b||!b.length)return true;if(!a||!a.length){b.forEach(c=>c.fill(0));return true}this.s.process(a[0],a[1]||a[0],b[0],b[1],b[0].length);return true}}
registerProcessor('keylock',KL);
