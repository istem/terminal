
/**
 * Registry for Terminal
 * 
 * @author me 2026
 */

class Registry
{	
	static path =
	{
		root    : '',
		core    : '',
		io      : '',
		command : '/commands',
		tool    : '/tools'
	};
	
	static _sources  = new Map ();
	
	static _schemas  = new Map ();
	static _wrappers = new Map ();
	static _commands = new Map ();
	static _tools    = new Map ();
	
	static list =
	{
		commands : () => Array.from ( Registry._commands.keys() ),
		schemas  : () => Array.from ( Registry._schemas.keys() ),
		tools    : () => Array.from ( Registry._tools.keys() )
	};
	
	static has =
	{
		command : ( v ) => Registry._commands.has ( v ),
		wrapper : ( v ) => Registry._wrappers.has ( v ),
		schema  : ( v ) => Registry._schemas.has ( v ),
		source  : ( v ) => Registry._sources.has ( v ),
		tool    : ( v ) => Registry._tools.has ( v )
	};
	
	static get =
	{
		command : ( v ) => Registry._commands.get ( v ),
		schema  : ( v ) => Registry._schemas.get ( v ),
		source  : ( v ) => Registry._sources.get ( v ),
		tool    : ( v ) => Registry._tools.get ( v )
	};
	
	static load =
	{
		core    : ( v ) => (Registry.get.source ( 'Loader' )).load ( 'core', v ),
		io      : ( v ) => (Registry.get.source ( 'Loader' )).load ( 'io', v ),
		command : ( v ) => (Registry.get.source ( 'Loader' )).load ( 'command', v ),
		tool    : ( v ) => (Registry.get.source ( 'Loader' )).load ( 'tool', v )		
	};
	
	static prefixes =
	{
		core    : { fn: '',         load: ''     },
		io      : { fn: 'Std_',     load: 'Std_' },
		command : { fn: 'Command_', load: ''     },
		tool    : { fn: 'Tool_',    load: ''     }
	};
	
	static coerces =
	{
		Number  : (v) => Number  ( v ),
		String  : (v) => String  ( v ),
		Boolean : (v) => Boolean ( v ),
		Date    : (v) => (new Date ( v )).getTime(),
		RegExp  : (v) => { try { return new RegExp(v);}catch(e){return Number.NaN;} },
		URL     : (v) => { try { return new URL(v);}catch(e){return Number.NaN;} },
		JSON    : (v) => { try { return JSON.parse(v);}catch(e){return Number.NaN;} }
	};
	
	static contract =
	{
		command :
		{
			constructorArgs : 2,
			staticProps :
			{
				schema : 'object'
			},
			methods : 
			{
				destructor  : 0, // async => fn.constructor.name === 'AsyncFunction'
				run         : 5,
				escape      : 1
			}
		},
		
		tool :
		{
			constructorArgs : 1,
			staticProps :
			{
				tool : 'string'
			},
			methods : 
			{
				destructor  : 0
			}
		}
	};
	
	static _keywords =
	{
		'@command_list' : () => Registry.list.commands (),
		'@command_available' : () => []
	};
	
	static keywords ( key, func )
	{
		if ( ! key )
		{
			return Registry._keywords;
		}

		Registry._keywords[ '@' + key ] = func;
	}
	
	static Wrapper;
	static Command;
	
	static putWrapper ( Wrapper )
	{
		Registry.Wrapper = Wrapper;
	}
	
	static putCommand ( Command )
	{
		Registry._sources.set ( 'Command', Command );
		Registry.Command = Command;
	}
		
	static put ( SourceRef )
	{
		let name;
		
		if ( typeof SourceRef.tool === 'string' )
		{
			name = Registry.prefixes.tool.fn + SourceRef.tool;
		}
		else if (
			typeof SourceRef.schema === 'object'
			&&
			typeof SourceRef.schema.name === 'string'
		) {
			name = Registry.prefixes.command.fn + SourceRef.schema.name;
		}
		else if ( typeof SourceRef.id === 'string' )
		{
			name = SourceRef.id;
		}
		else
		{
			throw new Stderr ( `Class '${SourceRef.name||'unknown'}': missing static string 'id' or 'schema.name' or 'tool' param`, 1 );
		}

		if ( ! Registry.has.source ( name ) )
		{
			Registry._sources.set ( name, SourceRef );
		}
	}
	
	static set ( command, Ref )
	{
		const CommandClass = Ref || Registry.get.source ( Registry.prefixes.command.fn + command );

		const Validator = (Registry.get.source ( 'Validator' ));
		
		Validator.validateCommand ( CommandClass );
		
		const schema = Validator.prepareSchema ( CommandClass.schema );
		
		if ( ! schema ) return;
		
		Registry._schemas.set ( schema.name, schema );
		
		if ( schema.wrapper )
		{
			Registry._wrappers.set ( schema.name, schema );
		}

		Registry._commands.set ( schema.name, CommandClass );

		if ( schema.tools && schema.tools.length )
		{
			const onload = ( _, ToolRef ) => 
			{
				if ( Validator.validateTool ( ToolRef ) )
				{
					Registry._tools.set ( ToolRef.tool, ToolRef );
				}
			};
			
			Registry.load.tool ({
				names  : schema.tools,
				onload : onload
			});
		}
	}
	
	static validate ( command, args )
	{
		return (Registry.get.source ( 'Validator' )).validate ( command, args );
	}
	
	static normalize ( command, args )
	{
		return (Registry.get.source ( 'Validator' )).normalize ( command, args );
	}
}


////////////////////////////////////////////////////////////////////////////////

/**
 * Registry Loader for Terminal
 * 
 * @author me 2026
 */

Registry.put ( class Loader
{
	static id = 'Loader';
	
	static async load ( kind, vars )
	{	
		const load = async ( name ) => 
		{
			if ( ! /^[a-zA-Z0-9_-]+$/.test ( name ) )
			{
				throw new Stderr ( `Incorrect name '${name}'` );
			}
			
			const Ref = await Loader._scripts ( kind, name, vars.signal || null );
			//const Ref = await RLoader._imports ( kind, name, vars.signal || null );
			
			if ( vars.onload )
			{
				vars.onload ( name, Ref );
			}
			
			return Ref;
		};
		
		try
		{
			const Refs = await Promise.all ( vars.names.map ( load ) );

			if ( vars.oncomplete )
			{
				vars.oncomplete ( /*Refs*/ );
			}
		}
		catch ( e )
		{
			// 404, not registered
			if ( vars.onerror )
			{
				vars.onerror ( e );
			}
		}
	}
	
	static _scripts ( kind, name, signal )
	{
		return new Promise ( ( resolve, reject ) =>
		{
			const path  = Registry.path.root + Registry.path [ kind ];
			const fname = Registry.prefixes [ kind ].fn + name;
			
			if ( Registry.has.source ( fname ) )
			{
				return resolve ( Registry.get.source ( fname ) );
			}
			
			const filename = `${path}/${(Registry.prefixes [ kind ].load + name)}.js`;
			
			const script = document.createElement ('script');
			script.src = filename;
			
			const clean = () =>
			{
				script.onload = null;
				script.onerror = null;
				script.parentNode.removeChild ( script );
			};
			
			const onabort = () =>
			{
				script.src = '';
				clean ();
				reject ( (signal && signal.aborted && signal.reason) || new Stderr ( 'Loading aborted...', 3 ) );
			};
			
			script.onload = () =>
			{
				clean ();
				if ( Registry.has.source ( fname ) )
				{
					resolve ( Registry.get.source ( fname ) );
				}
				else
				{
					reject ( new Stderr ( `Downloaded class '${fname}' is not registered!`, 3 ) );
				}
			};
			
			script.onerror = () =>
			{
				clean ();
				reject ( (signal && signal.aborted && signal.reason) || new Stderr ( `Loading error, '${name}'`, 1 ) );
			};
			
			document.getElementsByTagName('HEAD')[0].appendChild ( script );
		});
	}
	
	static async _imports ( kind, name, signal )
	{
		const path  = Registry.path.root + Registry.path [ kind ];
		const fname = Registry.prefixes [ kind ].fn + name;
		
		if ( ! Registry.has.source ( fname ) )
		{
			const filename = `${path}/${name}.js`;
			//const module = await import ( filename );
			Registry.put ( module.default || module[ fname ] );
		}

		return Registry.get.source ( fname );
	}
});


////////////////////////////////////////////////////////////////////////////////


/**
 * Stderr for Terminal
 * 
 * @author me 2026
 */

class Stderr extends Error
{
	err_codes =
	{
		0   : "OK",
		1   : 'ERR',
		2   : 'WRN',
		3   : 'INF',
		ERR : 'ERR',
		WRN : 'WRN',
		INF : 'INF',
		unkn: '?'
	};
	
	err_line = '';

	constructor ( message, code, line )
	{
		super ( message ); // super ( message, { cause } );

		this.name = this.err_codes [ code ] || this.err_codes.unkn;
		this.err_line = line || '';
	}
	
	toString ()
	{
		return this.name +
			' ' +
			this.message +
			(
				this.err_line
					? ', 0:' + this.err_line
					: ''
			);
	}
}

////////////////////////////////////////////////////////////////////////////////

( function () {
	
	let supportsSignal = false;
	try
	{
		const ac = new AbortController ();
		const opts = Object.defineProperty ( { }, 'signal',
		{
			get ()
			{
				supportsSignal = true;
				return ac.signal;
			}
		});
		window.addEventListener ( 'test-signal', null, opts );
		window.removeEventListener ( 'test-signal', null, opts );
	}
	catch ( e ) { }

	if ( supportsSignal ) return;

	const origAdd = EventTarget.prototype.addEventListener;
	
	EventTarget.prototype.addEventListener = function ( type, listener, options )
	{
		if ( options && typeof options === 'object' && options.signal )
		{
			//const signal = options.signal;
			const { signal, ...rest } = options;
			if ( signal.aborted ) return;
			
			const clean = Object.keys(rest).length ? rest : false;
			
			//origAdd.call ( this, type, listener, options );
			origAdd.call ( this, type, listener, clean );
			signal.addEventListener ( 'abort', () =>
				{
					this.removeEventListener ( type, listener, clean );
				},
				{ once: true }
			);
			return;
		}
		return origAdd.call ( this, type, listener, options );
	};
})();

////////////////////////////////////////////////////////////////////////////////

if ( typeof AbortSignal !== 'undefined' && ! AbortSignal.any )
{
	AbortSignal.any = function ( signals )
	{
		const controller = new AbortController();
		
		function onAbort ( e )
		{
			if ( ! controller.signal.aborted )
			{
				controller.abort ( e.reason || e.target.reason );
			}
			cleanup ();
		}
		
		function cleanup ()
		{
			for ( const signal of signals )
			{
				signal.removeEventListener ( 'abort', onAbort );
			}
		}
		
		for ( const signal of signals )
		{
			if ( signal.aborted )
			{
				onAbort ( signal );
				return controller.signal;
			}
			signal.addEventListener ( 'abort', onAbort, { once: true } );
		}
		
		return controller.signal;
	};
}
