import * as THREE from 'three';

/**
 * Stronger, readable shadows. Three.js shadows only block the sun's direct light, and this
 * game's soft sky lighting (the hemisphere light and the sky reflection) is bright enough to
 * wash them out until buildings look flat. This patch remembers how much each pixel is shadowed
 * from the sun and dims the sky light there too, and shades faces turned away from the sun a
 * little more. It edits the shared shader chunks, so every standard material gets it; import it
 * before anything is drawn.
 */
const SHADOW_LINE =
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';

const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
const begin = chunks.lights_fragment_begin;
if (begin.includes(SHADOW_LINE) && !begin.includes('pelaShadow')) {
  chunks.lights_fragment_begin =
    'float pelaShadow = 1.0;\n' +
    begin.replace(
      SHADOW_LINE,
      'float pelaSh = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n' +
        '\t\tdirectLight.color *= pelaSh;\n\t\tpelaShadow = min( pelaShadow, pelaSh );',
    );
  chunks.lights_fragment_end =
    chunks.lights_fragment_end +
    `
#if NUM_DIR_LIGHTS > 0
	{
		// Sky light is dimmed where the sun is blocked, and a little on faces turned from the sun.
		float pelaNdl = dot( normal, directionalLights[ 0 ].direction );
		float pelaOcc = mix( 0.5, 1.0, pelaShadow ) * mix( 0.7, 1.0, smoothstep( -0.35, 0.45, pelaNdl ) );
		reflectedLight.indirectDiffuse *= pelaOcc;
		reflectedLight.indirectSpecular *= mix( 0.65, 1.0, pelaShadow );
	}
#endif
`;
} else if (!begin.includes('pelaShadow')) {
  console.warn('PELAGORA: shadow tone patch did not apply (three.js shader chunk changed).');
}
