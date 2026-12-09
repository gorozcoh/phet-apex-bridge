/*
 * cz-phet-bridge.js v3 · Intranet Corazonista, Aula virtual (M0245)
 * Puente entre una simulación PhET compilada (Projectile Motion 1.0.33, marca adapted-from-phet)
 * y la página de la lección en APEX. Se inyecta antes de </body> del HTML compilado.
 *
 * Sale de la simulación (postMessage a la ventana madre):
 *   { source:'cz-phet', v:1, sim, type, seq, t, data }
 *   type: READY | SCREEN | FIRE | LANDED | TARGET_MOVED | RESET
 * Entra desde la ventana madre (solo desde el origen autorizado):
 *   { source:'cz-apex', type:'SET_TARGET', screen, x }
 *
 * Obligatorio en la URL del iframe: #czOrigin=<origen de la Intranet> (o ?czOrigin=)
 * Sin él, el puente no envía nada (nunca se usa '*').
 *
 * v3 (2026-12-09): SCREEN también al salir de (o volver a) la pantalla de inicio, aunque el índice de la pantalla no
 *     cambie (antes, Inicio -> Intro no avisaba porque Intro ya era la pantalla 0).
 *
 * Licencia: este archivo se publica junto con la versión adaptada (GPLv3 del código de la simulación).
 * Simulación: PhET Interactive Simulations, University of Colorado Boulder, CC BY 4.0. Adaptada.
 */
( function() {
  'use strict';

  var SIM = 'projectile-motion';
  // El origen de la Intranet llega despues de # (no viaja al servidor ni choca con los parametros de APEX);
  // se acepta tambien como parametro de la URL.
  var ORIGIN = new URLSearchParams( window.location.hash.replace( /^#/, '' ) ).get( 'czOrigin' )
               || new URLSearchParams( window.location.search ).get( 'czOrigin' );
  if ( !ORIGIN || window.parent === window ) { return; }

  var seq = 0;
  var settingTarget = false;
  var moveTimer = null;

  function round( v, d ) {
    if ( typeof v !== 'number' || !isFinite( v ) ) { return null; }
    var f = Math.pow( 10, d );
    return Math.round( v * f ) / f;
  }

  function post( type, data ) {
    seq++;
    try {
      window.parent.postMessage( { source: 'cz-phet', v: 1, sim: SIM, type: type, seq: seq, t: Date.now(), data: data || {} }, ORIGIN );
    }
    catch( e ) { /* la página madre no está disponible: no se hace nada */ }
  }

  function screenIndexOf( sim, model ) {
    for ( var i = 0; i < sim.screens.length; i++ ) {
      if ( sim.screens[ i ]._model === model ) { return i; }
    }
    return null;
  }

  function params0( sim, model ) {
    var type = model.selectedProjectileObjectTypeProperty.get();
    return {
      screen: screenIndexOf( sim, model ),
      angle: round( model.cannonAngleProperty.get(), 2 ),
      speed: round( model.launchVelocityProperty.get(), 3 ),
      height: round( model.cannonHeightProperty.get(), 3 ),
      mass: round( model.projectileMassProperty.get(), 4 ),
      diameter: round( model.projectileDiameterProperty.get(), 4 ),
      dragCoef: round( model.projectileDragCoefficientProperty.get(), 3 ),
      object: ( ( type && type.name ) || 'custom' ).replace( /[\u200e\u200f\u202a-\u202e]/g, '' ),
      air: !!model.airResistanceOnProperty.get(),
      gravity: round( model.gravityProperty.get(), 3 ),
      altitude: round( model.altitudeProperty.get(), 1 ),
      targetX: model.score ? round( model.score.targetXProperty.get(), 3 ) : null
    };
  }

  // Busca la trayectoria cuyo último punto aterrizó en x
  function landedTrajectory( model, x ) {
    var best = null;
    for ( var i = model.trajectories.length - 1; i >= 0; i-- ) {
      var tr = model.trajectories.get( i );
      var n = tr.dataPoints.length;
      if ( !n ) { continue; }
      var last = tr.dataPoints.get( n - 1 );
      if ( last.reachedGround && Math.abs( last.position.x - x ) < 1e-6 ) { best = { tr: tr, last: last }; break; }
    }
    return best;
  }

  function hookModel( sim, model ) {
    if ( !model || model.__czHooked ) { return; }
    model.__czHooked = true;

    var origFire = model.cannonFired;
    model.cannonFired = function() {
      post( 'FIRE', params0( sim, model ) );
      return origFire.apply( this, arguments );
    };

    var origReset = model.reset;
    model.reset = function() {
      post( 'RESET', { screen: screenIndexOf( sim, model ) } );
      return origReset.apply( this, arguments );
    };

    if ( model.score ) {
      var score = model.score;
      var origScore = score.scoreIfWithinTarget;
      score.scoreIfWithinTarget = function( projectileX ) {
        var r = origScore.apply( this, arguments );
        var found = landedTrajectory( model, projectileX );
        post( 'LANDED', {
          screen: screenIndexOf( sim, model ),
          x: round( projectileX, 3 ),
          stars: score.numberOfStars || 0,
          targetX: round( score.targetXProperty.get(), 3 ),
          maxHeight: found && found.tr.apexPoint ? round( found.tr.apexPoint.position.y, 3 ) : null,
          time: found ? round( found.last.time, 3 ) : null,
          angle: found ? round( found.tr.dataPoints.get( 0 ).velocity.angle() * 180 / Math.PI, 2 ) : null,
          speed: found ? round( found.tr.dataPoints.get( 0 ).velocity.magnitude(), 3 ) : null,
          height: found ? round( found.tr.dataPoints.get( 0 ).position.y, 3 ) : null,
          air: found ? found.tr.dataPoints.get( 0 ).airDensity > 0 : null
        } );
        return r;
      };

      score.targetXProperty.lazyLink( function( x ) {
        if ( settingTarget ) { return; }
        clearTimeout( moveTimer );
        moveTimer = setTimeout( function() {
          post( 'TARGET_MOVED', { screen: screenIndexOf( sim, model ), x: round( x, 3 ) } );
        }, 400 );
      } );
    }
  }

  function hookAll( sim ) {
    for ( var i = 0; i < sim.screens.length; i++ ) {
      hookModel( sim, sim.screens[ i ]._model );
    }
  }

  window.addEventListener( 'message', function( e ) {
    if ( e.origin !== ORIGIN || e.source !== window.parent ) { return; }
    var m = e.data;
    if ( !m || m.source !== 'cz-apex' ) { return; }
    var sim = window.phet && window.phet.joist && window.phet.joist.sim;
    if ( !sim ) { return; }
    if ( m.type === 'SET_TARGET' && typeof m.x === 'number' ) {
      var screen = sim.screens[ m.screen || 0 ];
      var model = screen && screen._model;
      if ( model && model.score ) {
        settingTarget = true;
        model.score.targetXProperty.set( m.x );
        settingTarget = false;
      }
    }
  } );

  var tries = 0;
  var timer = setInterval( function() {
    tries++;
    var sim = window.phet && window.phet.joist && window.phet.joist.sim;
    if ( sim && sim.screens && sim.screenIndexProperty ) {
      clearInterval( timer );
      hookAll( sim );
      sim.screenIndexProperty.link( function( idx ) {
        hookAll( sim ); // los modelos se crean al entrar a cada pantalla
        post( 'SCREEN', { screen: idx, showingHome: sim.showHomeScreenProperty ? !!sim.showHomeScreenProperty.get() : null } );
      } );
      if ( sim.showHomeScreenProperty ) {
        // v3: al salir de la pantalla de inicio (o volver) se avisa aunque el indice no cambie.
        sim.showHomeScreenProperty.lazyLink( function( home ) {
          hookAll( sim );
          post( 'SCREEN', { screen: sim.screenIndexProperty.get(), showingHome: !!home } );
        } );
      }
      // joist construye los modelos de las pantallas poco a poco después del arranque: se revisa cada segundo
      setInterval( function() { hookAll( sim ); }, 1000 );
      post( 'READY', { screens: sim.screens.length, version: '1.0.33', bridge: 3 } );
    }
    else if ( tries > 120 ) { clearInterval( timer ); }
  }, 250 );
} )();
