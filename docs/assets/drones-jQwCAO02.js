import{Bt as e,F as t,Gt as n,Ht as r,I as i,L as a,Nt as o,Ot as s,Q as c,R as l,Rt as u,St as d,U as f,Ut as p,W as m,Z as h,at as g,gt as _,ht as v,jt as y,mt as b,nt as x,pt as S,q as C,tt as w,v as T,vt as ee,wt as E,zt as D}from"./models-DW_vkd6o.js";var O={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},k=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},te=new ee(-1,1,1,-1,0,1),ne=new class extends a{constructor(){super(),this.setAttribute(`position`,new c([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new c([0,2,0,0,2,0],2))}},A=class{constructor(e){this._mesh=new b(ne,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,te)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},j=class extends k{constructor(t,n=`tDiffuse`){super(),this.textureID=n,this.uniforms=null,this.material=null,t instanceof y?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=e.clone(t.uniforms),this.material=new y({name:t.name===void 0?`unspecified`:t.name,defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new A(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},M=class extends k{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},N=class extends k{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},P=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let i=e.getSize(new r);this._width=i.width,this._height=i.height,t=new n(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:x}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new j(O),this.copyPass.material.blending=0,this.timer=new u}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}M!==void 0&&(r instanceof M?n=!0:r instanceof N&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new r);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},F=class extends k{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new f}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},I={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new f(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},L=class t extends k{constructor(t,i=1,a,o){super(),this.strength=i,this.radius=a,this.threshold=o,this.resolution=t===void 0?new r(256,256):new r(t.x,t.y),this.clearColor=new f(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let s=Math.round(this.resolution.x/2),c=Math.round(this.resolution.y/2);this.renderTargetBright=new n(s,c,{type:x,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new n(s,c,{type:x,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let r=new n(s,c,{type:x,depthBuffer:!1});r.texture.name=`UnrealBloomPass.v`+e,r.texture.generateMipmaps=!1,this.renderTargetsVertical.push(r),s=Math.round(s/2),c=Math.round(c/2)}let l=I;this.highPassUniforms=e.clone(l.uniforms),this.highPassUniforms.luminosityThreshold.value=o,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new y({uniforms:this.highPassUniforms,vertexShader:l.vertexShader,fragmentShader:l.fragmentShader}),this.separableBlurMaterials=[];let u=[6,10,14,18,22];s=Math.round(this.resolution.x/2),c=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(u[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new r(1/s,1/c),s=Math.round(s/2),c=Math.round(c/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=i,this.compositeMaterial.uniforms.bloomRadius.value=.1;let d=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=d,this.bloomTintColors=[new p(1,1,1),new p(1,1,1),new p(1,1,1),new p(1,1,1),new p(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=e.clone(O.uniforms),this.blendMaterial=new y({uniforms:this.copyUniforms,vertexShader:O.vertexShader,fragmentShader:O.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new f,this._oldClearAlpha=1,this._basic=new v,this._fsQuad=new A(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),i=Math.round(t/2);this.renderTargetBright.setSize(n,i);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,i),this.renderTargetsVertical[e].setSize(n,i),this.separableBlurMaterials[e].uniforms.invSize.value=new r(1/n,1/i),n=Math.round(n/2),i=Math.round(i/2)}render(e,n,r,i,a){e.getClearColor(this._oldClearColor),this._oldClearAlpha=e.getClearAlpha();let o=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),a&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,e.setRenderTarget(null),e.clear(),this._fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this._fsQuad.render(e);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=t.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[n]),e.clear(),this._fsQuad.render(e),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=t.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[n]),e.clear(),this._fsQuad.render(e),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this._fsQuad.render(e),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(r),this._fsQuad.render(e)),e.setClearColor(this._oldClearColor,this._oldClearAlpha),e.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let i=[],a=[];for(let n=1;n<e;n+=2){let r=t[n],o=n+1<e?t[n+1]:0,s=r+o;i.push((n*r+(n+1)*o)/s),a.push(s)}return new y({defines:{KERNEL_PAIRS:i.length},uniforms:{colorTexture:{value:null},invSize:{value:new r(.5,.5)},direction:{value:new r(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:i},gaussianWeights:{value:a}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new y({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};L.BlurDirectionX=new r(1,0),L.BlurDirectionY=new r(0,1);var R={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},z=class extends k{constructor(){super(),this.isOutputPass=!0,this.uniforms=e.clone(R.uniforms),this.material=new E({name:R.name,uniforms:this.uniforms,vertexShader:R.vertexShader,fragmentShader:R.fragmentShader}),this._fsQuad=new A(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},m.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},B=(e,t,n)=>[e,{id:e,name:t,color:n}],V=Object.fromEntries([B(`water`,`Fresh Water`,`#7fd9ff`),B(`kelp`,`Kelp`,`#4fb27a`),B(`nutrientBars`,`Nutrient Bars`,`#f2c46b`),B(`kelpTea`,`Kelp Tea`,`#9ed46a`),B(`scrap`,`Scrap`,`#c2774a`),B(`fish`,`Fish`,`#8ec5d6`),B(`proteinFillets`,`Protein Fillets`,`#ff9a8a`),B(`algae`,`Algae`,`#6fd18f`),B(`fiber`,`Algae Fiber`,`#b9d77a`),B(`workwear`,`Workwear`,`#8fa3ff`),B(`synthAle`,`Synth-Ale`,`#e8b35a`),B(`alloy`,`Alloy Plates`,`#a9b8c6`),B(`silica`,`Silica`,`#e6dcc0`),B(`smartGlass`,`Smart Glass`,`#7ff0ff`),B(`bioplastic`,`Bioplastic`,`#d49be8`),B(`bioGoods`,`Bioplastic Goods`,`#ff7fc8`),B(`wafers`,`Silicon Wafers`,`#c9d2ff`),B(`microchips`,`Microchips`,`#62ffb0`),B(`climatePods`,`Climate Pods`,`#9fe8ff`),B(`coral`,`Coral`,`#ff8c6b`),B(`coralBread`,`Coral Bread`,`#e9b07a`),B(`saltcane`,`Saltcane`,`#d6e08a`),B(`seaRum`,`Sea-Rum`,`#c46a3a`),B(`coolantGel`,`Coolant Gel`,`#5fe0d0`),B(`coolingSuits`,`Cooling Suits`,`#4ab0ff`),B(`rareEarths`,`Rare Earths`,`#b07cff`),B(`coffeeCherries`,`Coffee Cherries`,`#d8463c`),B(`heirloomCoffee`,`Heirloom Coffee`,`#8a5a3c`)]),H=Object.keys(V),U=[`scrap`,`alloy`,`smartGlass`];function W(){let e=document.createElement(`canvas`);e.width=e.height=256;let t=e.getContext(`2d`);t.fillStyle=`#4a4f52`,t.fillRect(0,0,256,256);let n=256/6,r=7,i=()=>(r=r*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<6;e++){let r=256/3,a=e%2?r/2:0;for(let o=-1;o<4;o++){let s=o*r+a,c=104+Math.floor(i()*22);t.fillStyle=`rgb(${c},${c+3},${c+5})`,t.fillRect(s+3,e*n+3,79.33333333333333,36.666666666666664),t.fillStyle=`rgba(255,255,255,0.12)`,t.fillRect(s+3,e*n+3,79.33333333333333,3),t.fillStyle=`rgba(0,0,0,0.12)`,t.fillRect(s+3,e*n+n-6,79.33333333333333,3)}}for(let e=0;e<900;e++)t.fillStyle=`rgba(0,0,0,${i()*.08})`,t.fillRect(i()*256,i()*256,2,2);let a=new l(e);return a.colorSpace=s,a.anisotropy=4,a}var G=null;function K(){return{mat:{paver:new _({map:W(),roughness:.85,metalness:.05}),kerb:new _({color:9407622,roughness:.9}),trim:new _({color:2832194,roughness:.45,metalness:.55}),guide:new _({color:6289151,emissive:3991807,emissiveIntensity:.7,roughness:.3}),lamp:new _({color:0xffd27a,emissive:0xffb84a,emissiveIntensity:1.1,roughness:.4}),wood:new _({color:8019782,roughness:.8})},geo:{slab:new t(1,1,1),kerb:new t(1,1,1),guide:new t(1,1,1),post:new C(.035,.045,1.15,8).translate(0,.575,0),head:new t(.16,.06,.16),bench:new t(.7,.06,.24)}}}var q=()=>(G??=K()).mat;function J(e,t=2,n=0){let{mat:r,geo:i}=G??=K(),a=[...e],o=new Set(a.map(([e,t])=>`${e},${t}`)),s=(e,t)=>o.has(`${e},${t}`),c=new w,l=[[0,-1,0],[1,0,1],[0,1,2],[-1,0,3]],u=[],f=[],m=[],h=[],_=[],v=[],y=[],b=(e,t,n,r,i,a,o=0)=>new S().compose(new p(e,t,n),new d().setFromAxisAngle(new p(0,1,0),o),new p(r,i,a)),x=.07;for(let[e,r]of a){let i=(e+.5)*t,a=(r+.5)*t;u.push(b(i,n+x/2,a,t,x,t)),m.push(b(i,n+x+.006,a,.16,.012,.16));let o=[];for(let[c,u,d]of l){let l=s(e+c,r+u),p=c!==0;l?m.push(b(i+c*t*.25,n+x+.006,a+u*t*.25,p?t/2:.07,.012,p?.07:t/2)):(o.push(d),f.push(b(i+c*(t/2-.08),n+.07,a+u*(t/2-.08),p?.16:t,.14,p?t:.16)))}let c=(Math.imul(e,73856093)^Math.imul(r,19349663))>>>0;if(o.length&&c%4==0){let[e,r]=l[o[0]],s=e!==0,c=i+e*(t/2-.1)+(s?0:t*.3),u=a+r*(t/2-.1)+(s?t*.3:0);h.push(b(c,n+.14,u,1,1,1)),_.push(b(c,n+1.32,u,1,1,1))}else if(o.length&&c%7==3){let[e,r]=l[o[o.length-1]],s=e===0?0:Math.PI/2,c=i+e*(t/2-.35),u=a+r*(t/2-.35);v.push(b(c,n+x+.25,u,1,1,1,s)),y.push(b(c,n+x+.12,u,.08/.7,4,1,s))}}let C=(e,t,n,r=!1)=>{if(!n.length)return;let i=new g(e,t,n.length);n.forEach((e,t)=>i.setMatrixAt(t,e)),i.receiveShadow=!0,i.castShadow=r,c.add(i)};return C(i.slab,r.paver,u),C(i.kerb,r.kerb,f,!0),C(i.guide,r.guide,m),C(i.post,r.trim,h,!0),C(i.head,r.lamp,_),C(i.bench,r.wood,v,!0),C(i.bench,r.trim,y),c}var Y=600,X=(e,t,n=0,r={})=>new _({color:e,roughness:t,metalness:n,...r});function Z(e,t){let n=e.clone().applyMatrix4(t);for(let e of Object.keys(n.attributes))e!==`position`&&e!==`normal`&&n.deleteAttribute(e);return n.index?n:n.setIndex([...Array(n.attributes.position.count).keys()])}var Q=(e,t,n,r=0,i=0,a=0,o=1,s=1,c=1)=>new S().compose(new p(e,t,n),new d().setFromEuler(new h(r,i,a)),new p(o,s,c)),$=[[.46,.4],[-.46,.4],[.46,-.4],[-.46,-.4]];function re(){let e=Z(new o(1,20,12),Q(0,.02,0,0,0,0,.3,.13,.42)),n=Z(new o(1,16,8,0,Math.PI*2,0,Math.PI/2),Q(0,.09,.16,0,0,0,.16,.09,.2)),r=[];for(let[e,n]of $){let i=Math.hypot(e,n);r.push(Z(new t(.05,.04,i),Q(e/2,.03,n/2,0,Math.atan2(e,n),0))),r.push(Z(new D(.2,.025,6,20),Q(e,.08,n,Math.PI/2))),r.push(Z(new C(.045,.05,.08,10),Q(e,.06,n)))}for(let e of[-.2,.2]){r.push(Z(new t(.03,.03,.62),Q(e,-.2,0)));for(let n of[-.18,.18])r.push(Z(new t(.025,.16,.025),Q(e*.85,-.12,n,0,0,e>0?-.25:.25)))}for(let e of[-.17,.17])r.push(Z(new t(.03,.22,.05),Q(e,-.18,0,0,0,e>0?.15:-.15)));let a=Z(new D(1,.06,6,28),Q(0,.02,0,Math.PI/2,0,0,.305,.43,1)),s=(e,t,n)=>{let r=Z(e,t),a=new f(n),o=new Float32Array(r.attributes.position.count*3);for(let e=0;e<o.length;e+=3)a.toArray(o,e);return r.setAttribute(`color`,new i(o,3)),r},c=new o(.035,8,6),l=T([s(c,Q(.31,.02,.05),0xff3a3a),s(c,Q(-.31,.02,.05),3866474),s(c,Q(0,.04,-.42),0xffffff),s(new C(.14,.14,.02,16),Q(0,-.1,0),4649215),...$.map(([e,t])=>s(new D(.2,.012,4,20),Q(e,.105,t,Math.PI/2),4649215))]),u=T([Z(new t(.34,.012,.05),Q(0,0,0,.18,0,0)),Z(new C(.03,.03,.03,8),Q(0,0,0))]),d=T([Z(new t(.32,.26,.32),Q(0,0,0))]),p=T([Z(new t(.335,.04,.335),Q(0,.06,0)),Z(new t(.335,.04,.335),Q(0,-.06,0))]);return{shell:e,canopy:n,frame:T(r),stripe:a,lights:l,blade:u,crate:d,straps:p}}var ie=class{group=new w;parts=[];body;blades;cargo;straps;state=new Map;m=new S;m2=new S;q=new d;e=new h(0,0,0,`YXZ`);s=new p;p=new p;c=new f;last=performance.now();lightMaterial=new v({vertexColors:!0,toneMapped:!1});constructor(){let e=re(),t=(e,t,n=Y,r=!1)=>{let i=new g(e,t,n);return i.count=0,i.frustumCulled=!1,i.castShadow=r,this.group.add(i),this.parts.push(i),i};this.body=[t(e.shell,X(0xe9ecea,.35,.1),Y,!0),t(e.canopy,X(1920860,.05,.4,{emissive:800064,emissiveIntensity:.6})),t(e.frame,X(2832194,.45,.6),Y,!0),t(e.stripe,X(0xe8a630,.5,.2)),t(e.lights,this.lightMaterial)],this.blades=t(e.blade,X(1711908,.5,.3,{transparent:!0,opacity:.75}),Y*4),this.cargo=t(e.crate,X(0xffffff,.65),Y,!0),this.straps=t(e.straps,X(2832194,.6,.3))}update(e,t){let n=performance.now(),r=Math.min(.1,(n-this.last)/1e3);this.last=n;let i=n/1e3,a=.62+Math.max(0,t-.55)*1.4,o=0,s=0;for(let t of e){if(o>=Y)break;let e=this.state.get(t);e||this.state.set(t,e={x:t.x,z:t.z,yaw:0,pitch:0,roll:0,spin:Math.random()*6});let n=(t.x-e.x)/Math.max(r,.001),c=(t.z-e.z)/Math.max(r,.001),l=Math.hypot(n,c);e.x=t.x,e.z=t.z;let u=0;if(l>.05){let t=Math.atan2(n,c)-e.yaw;t=Math.atan2(Math.sin(t),Math.cos(t)),e.yaw+=t*Math.min(1,r*6),u=t}let d=Math.min(1,r*4);e.pitch+=(Math.min(.35,l*.04)-e.pitch)*d,e.roll+=(Math.max(-.4,Math.min(.4,-u*.8))-e.roll)*d,e.spin+=r*38,this.e.set(e.pitch,e.yaw,e.roll),this.q.setFromEuler(this.e);let f=Math.sin(i*3+e.spin*.01)*.03;this.p.set(t.x,t.y+f,t.z),this.s.setScalar(a),this.m.compose(this.p,this.q,this.s);for(let e of this.body)e.setMatrixAt(o,this.m);for(let t=0;t<4;t++){let[n,r]=$[t];this.m2.makeRotationY(e.spin*(t%2?1:-1)+t),this.m2.setPosition(n,.12,r),this.blades.setMatrixAt(o*4+t,this.m2.premultiply(this.m))}o++,t.good&&t.amount>0&&(this.m2.makeTranslation(0,-.33,0),this.m2.premultiply(this.m),this.cargo.setMatrixAt(s,this.m2),this.straps.setMatrixAt(s,this.m2),this.cargo.setColorAt(s,this.c.set(V[t.good].color)),s++)}this.state.size>e.length*2&&this.state.clear();for(let e of this.body)e.count=o;this.blades.count=o*4,this.cargo.count=s,this.straps.count=s;for(let e of this.parts)e.instanceMatrix.needsUpdate=!0;this.cargo.instanceColor&&(this.cargo.instanceColor.needsUpdate=!0)}};export{H as a,L as c,j as d,V as i,F as l,q as n,U as o,J as r,z as s,ie as t,P as u};