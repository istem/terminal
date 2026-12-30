////////////////////////////////////////////////////////////////////////////////
//                          Boot for Terminal                                 //
////////////////////////////////////////////////////////////////////////////////

if ( typeof Registry !== 'function' )
{
	throw new Error ( "Load 'Registry.js' first, please" );
}

// Path to Terminal core js
Registry.path.root = './terminal';      // './terminal';

// Other paths (optional)
//Registry.path.command = '/commands'; // './terminal/commands';
//Registry.path.tool = '/tools';       // './terminal/tools';

// Install Core
function install_core ( )
{
	const terminal_core =
	[
		'Terminal',
		'Lexer',
		'Shell',
		'StdIO',
		'Runner',
		'Command',
		'Validator',
		'HelpBuilder'
	];
	
	Registry.load.core (
	{
		names      : terminal_core,
		oncomplete : install_commands
	});
}

// Install Commands
function install_commands ( clb )
{
	const commands =
	[
		'install',
		'help',
		'history',
		'reset',
		'clear',
		'grep',
		'less',
		'game',
		'manual',
		'echo',
		'chat',
		'exit'
	];

	Registry.load.command (
	{
		names      : commands,
		onload     : ( c, r ) => Registry.set ( c, r ),
		oncomplete : () => document.dispatchEvent
			(
				new CustomEvent ( 'terminal-ready' )
			)
	});
}

install_core ();

////////////////////////////////////////////////////////////////////////////////
