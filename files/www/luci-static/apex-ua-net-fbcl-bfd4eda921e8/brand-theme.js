(function(scope){
 'use strict';
 function luminance(rgb){return rgb.map(function(v){v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);}).reduce(function(n,v,i){return n+v*[0.2126,0.7152,0.0722][i];},0);}
 function contrast(a,b){var x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
 function hsl(rgb){
  var r=rgb[0]/255,g=rgb[1]/255,b=rgb[2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2,h=0,s=0;
  if(d){s=d/(1-Math.abs(2*l-1));h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;h=((h/6)%1+1)%1;}
  return [h,s,l];
 }
 function rgb(h,s,l){
  var c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h*6)%2-1)),m=l-c/2,v;
  switch(Math.floor(h*6)%6){case 0:v=[c,x,0];break;case 1:v=[x,c,0];break;case 2:v=[0,c,x];break;case 3:v=[0,x,c];break;case 4:v=[x,0,c];break;default:v=[c,0,x];}
  return v.map(function(n){return Math.round((n+m)*255);});
 }
 function palette(raw,dark){
  if(typeof raw!=='string'||!/^#?[0-9a-f]{6}$/i.test(raw.trim()))return null;
  raw=raw.trim().replace(/^#/,'');var color=[0,2,4].map(function(i){return parseInt(raw.slice(i,i+2),16);});
  var surface=dark?[24,34,48]:[255,255,255],h=hsl(color);
  for(var i=0;i<100&&contrast(color,surface)<4.5;i++){h[2]=Math.max(0,Math.min(1,h[2]+(dark?0.01:-0.01)));color=rgb(h[0],h[1],h[2]);}
  return {color:color,on:contrast(color,[255,255,255])>=contrast(color,[0,0,0])?'#fff':'#000'};
 }
 function apply(root,raw,dark){
  var p=palette(raw,dark),keys=['--blue','--on-blue','--brand-rgb'];
  if(!p){keys.forEach(function(k){root.style.removeProperty(k);});return;}
  root.style.setProperty('--blue','rgb('+p.color.join(',')+')');
  root.style.setProperty('--on-blue',p.on);root.style.setProperty('--brand-rgb',p.color.join(','));
 }
 var api={apply:apply,palette:palette,contrast:contrast};
 if(typeof module==='object'&&module.exports)module.exports=api;else scope.ApexBrandTheme=api;
})(typeof window==='object'?window:globalThis);
