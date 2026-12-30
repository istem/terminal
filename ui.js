
////////////////////////////////////////////////////////////////////////////////
//                                                                            //
//                           Terminal ( UI )                                  //
//                                                                            //
////////////////////////////////////////////////////////////////////////////////

const SETTINGS = 
{
	STORAGE_KEY : 'TERMINAL_STORE',
	TERM_INIT   : "OK Welcome, 0:1\nTry 'help' for more info..."
};

////////////////////////////////////////////////////////////////////////////////

let TRMNL = null;

const container = '#wshell';
const pwrButton = '#pwr-btn';
const crtButton = '#crt-btn';

////////////////////////////////////////////////////////////////////////////////

function $ ( selector, elm )
{
	return ( elm || document ).querySelector ( selector ) || {};
}

function $$ ( selector, elm )
{
	return ( elm || document ).querySelectorAll ( selector ) || [];
}

////////////////////////////////////////////////////////////////////////////////

function openTerminal ()
{
	if ( TRMNL )
	{
		return ( TRMNL = TRMNL.destroy () );
	}

	if ( document.readyState === 'loading' )
	{
		return document.addEventListener (
				'DOMContentLoaded',
				openTerminal,
				{ once: true }
			);
	}

	$( container ).classList.remove ( 'hidden' );
	
	Registry.path.root = './terminal';

	TRMNL = new Terminal ( "#shell", SETTINGS.TERM_INIT, closeTerminal );
	TRMNL.clickclack = true;
}

function closeTerminal ()
{
	$( container ).classList.add ( 'hidden' );
	
	if ( TRMNL )
	{
		TRMNL = TRMNL.destroy ();
	}
}

////////////////////////////////////////////////////////////////////////////////

function handleButtons ()
{
	let actived = false;

	function status ( id, active )
	{
		if ( typeof active !== 'undefined' )
		{
			$( id ).classList.toggle ( 'active', active );
			$( id ).setAttribute ( 'aria-pressed', String ( active ) );
		}
		else
		{
			return $( id ).classList.contains( 'active' );
		}
	}

	$( pwrButton ).addEventListener ( 'click', function ()
	{
		const active = ! status ( pwrButton );

		status ( pwrButton, active );

		$( container ).classList.toggle ( 'power', active );
		$( container ).classList.toggle ( 'eff', active );

		if ( TRMNL && active ) 
		{
			TRMNL.focus();
		}

		if ( ! active )
		{
			actived = status ( crtButton );
			status ( crtButton, active );
		}
		else
		{
			status ( crtButton, actived );
		}
	});

	$( crtButton ).addEventListener ( 'click', function ()
	{
		if ( ! status ( pwrButton ) ) return;

		const active = ! status ( crtButton );

		status ( crtButton, active );

		$( container ).classList.toggle ( 'clear', ! active );
	});
	
	if ( $( container ).classList.contains ( 'power' ) )
	{
		status ( pwrButton, true );
	}

	handleVirtualKeys ();
}

function handleVirtualKeys ()
{
	const btn = '.power-btn';
	
	if ( ! $$( btn ).length )
	{
		return;
	}
	
	[].slice.call( $$( btn ) ).forEach ( function ( elm )
	{
		elm.addEventListener ( 'contextmenu',
			function(e)
			{
				e.preventDefault();
			}
		);
	});

	var tmr = null;
	
	var keyRepeat = function ( key )
	{
		tmr = setInterval ( keyPress, 100, key );
	};
	
	var keyPress = function ( key )
	{
		if ( TRMNL )
		{
			TRMNL.fakeKeydown ( key );
			TRMNL.focus();
			
			if ( key === 'Home' )
			{
				TRMNL.cursorHome ();
			}
			else if ( key === 'End' )
			{
				TRMNL.cursorEnd ();
			}
		}
	};
	
	[].slice.call( $$( btn + '.key') ).forEach ( function ( elm )
	{
		elm.addEventListener( 'pointerdown', function ( e )
		{
			e.preventDefault();
			
			var key = e.target.getAttribute ('data-key')
					|| e.target.parentNode.getAttribute ('data-key')
					|| 'Nope';
			
			keyPress ( key );
			tmr = setTimeout ( keyRepeat, 300, key );
		});

		elm.addEventListener( 'pointerup', function ( e )
		{
			clearTimeout ( tmr );
			clearInterval ( tmr );
		});
		
		elm.addEventListener( 'pointercancel', function ( e )
		{
			clearTimeout ( tmr );
			clearInterval ( tmr );
		});
	});
}

////////////////////////////////////////////////////////////////////////////////

document.addEventListener ( 'terminal-ready', openTerminal );
document.addEventListener ( 'DOMContentLoaded', handleButtons );

////////////////////////////////////////////////////////////////////////////////
