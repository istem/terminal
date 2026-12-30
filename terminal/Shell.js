
/** 
 * Shell for Tools Terminal
 * 
 * @author me 2026
 */

Registry.put ( class Shell
{
	static id = 'Shell';

	_ac = new AbortController();
	
	terminal;
	
	Runner;
	StdIO;

	_command =
	{
		pid     : 0,
		ac      : null,
		signal  : null,
		current : '',
		redirects : [],

		reset ()
		{
			this.pid = 0;
			this.current = '';
			this.redirects = [];
		}
	};

	busy () { return !! this._command.pid; }

	log =
	{
		store   : null,
		_key    : 'history',
		_buffer : [],
		_index  : -1,
		draft   : '',

		init ( store )
		{
			this.store = store;
			this.store.subs ( this._key, ( o, n ) => ( this._buffer = n ) );
			
			const saved = this.store.get ( this._key );
			
			this._buffer = saved ? saved : [];
		},

		clear ( index )
		{
			if ( !! index )
			{
				if ( index > 0 && index <= this._buffer.length )
				{
					this._buffer.splice ( index-1, 1 );
				}
			}
			else
			{
				this._buffer = [];
			}
			this.reset();
			this.store.set ( this._key, this._buffer );
		},
		
		reset ()
		{
			this._index = -1;
			this.draft  = '';
		},
		
		get length ()
		{
			return this._buffer.length;
		},
		
		get command ()
		{
			return this._buffer[ this.index ];
		},
		set command ( command )
		{
			this._buffer.push ( command );
			this.store.set ( this._key, this._buffer );
		},
		
		get index()
		{
			return this._index;
		},
		set index( index )
		{
			this._index = index;
		},
		
		get last ()
		{
			return this._buffer[ this._buffer.length - 1 ];
		}
	};
	
	buffer =
	{
		_buffer : [],
		pipes   : [],
		
		reset ()
		{
			this._buffer = [];
			this.pipes   = [];
		},
		
		get length ()
		{
			return this._buffer.length;
		},
		
		push ( val )
		{
			this._buffer.push ( val );
		},
		
		get ( index )
		{
			return this._buffer[ index ] || void 0;
		},

		set ( index, val )
		{
			this._buffer[ index ] = val;
		},
		
		flush ()
		{
			const copy = Array.from ( this._buffer );
			this._buffer = [];

			return copy;
		}
	};
	
	clack ()
	{
		this.StdIO.audio.beep ( .01, 0, 1 );
	}
		
	constructor ( signal, terminal )
	{
		if ( signal )
		{
			if ( signal.aborted )
			{
				return this.destructor();
			}
			
			signal.addEventListener (
				'abort',
				( e ) => this.destructor ( e || signal.reason ),
				{
					once   : true,
					signal : this._ac.signal
				}
			);
		}

		// Registry
		if ( typeof Registry !== 'function' )
		{
			throw new Stderr ( `Registry class not found...`, 1 );
		}
		
		// Lexer
		if ( ! Registry.has.source ( 'Lexer' ) )
		{
			throw new Stderr ( `Lexer class not found...`, 1 );
		}
		
		// Helps
		if ( ! Registry.has.source ( 'HelpBuilder' ) )
		{
			throw new Stderr ( `HelpBuilder class not found...`, 1 );
		}

		// Runner
		if ( ! Registry.has.source ( 'Runner' ) )
		{
			throw new Stderr ( `Runner class not found...`, 1 );
		}

		// StdIO
		if ( ! Registry.has.source ( 'StdIO' ) )
		{
			throw new Stderr ( `StdIO class not found...`, 1 );
		}
		
		// Terminal
		this.terminal = terminal;
		this.terminal.state ('busy');
		
		this.io.name = this.terminal.name;
		this.io.bindKeys = this.terminal.bind;
		
		this.Runner = new (Registry.get.source ( 'Runner' )) ();
		
		//this.IO	
		this.StdIO = new (Registry.get.source ( 'StdIO' )) ( this.terminal.name, signal );

		this.StdIO.onready ({
			screen  : this.terminal.stdout,
			storage : ( store ) => this.log.init ( store ),
			complete: () => this.terminal.state ( 'wait' )
		});
	}
	
	destructor ( e )
	{
		if ( this._ac.signal.aborted )
		{
			return;
		}

		this._ac.abort ();
		
		for ( let k in this.io )
		{
			this.io[ k ] = null;
		}

		this.terminal.destroy();
		
		this.log    = 
		this.buffer =
		this.terminal = null;

		this.Runner    = 
		this.StdIO = null;
	}
	
	kill ( e )
	{
		const ekey = e.key.toLowerCase();
		
		let sigterm = 0;
			
		if ( ekey === 'c' && ( e.ctrlKey || e.metaKey ) )
		{
			sigterm = 2;
		}
		else if ( ekey === 'escape' )
		{
			sigterm = 15;
		}

		if ( this._command.pid && sigterm )
		{
			this.Runner.kill ( this._command.pid, sigterm );
		}
	}
		
	print ( state, command, result /*string*/ )
	{
		this.start ( state, command );
		return this.end ( result );
	}
	
	pprint ( state, command, result /*array*/ )
	{
		this.start ( state, command );
		
		const out = () => result.map( v => this.output(v) ) && this.end();
		
		if ( result.length < (this.terminal.grid().rows - 2) )
		{
			return out();
		}

		this.output ( `output all ${result.length} rows? (y/n)` );
		this.io.bindKeys (
			( e ) =>
			{
				this.output ( null, 1 );
				
				const ekey = e.detail.key.toLowerCase();

				switch ( ekey )
				{
					case 'y': case 'н':
							out ();
						break;
					default:
						this.end ( '' );
				}
				this.io.clack ();
				this.terminal.state ( 'wait', command );
			},
			{
				once   : true,
				signal : this._ac.signal
			}
		);
	}
	
	// terminal -> this.SHELL.exec ( command )
	exec ( command )
	{
		this._command.pid = -1;
		
		if ( this.log.last !== command )
		{
			this.log.command = command;
		}						
		this.log.reset();

		try
		{
			const pipes = Registry.get.source ( 'Lexer' ).parse ( command );

			if ( ! pipes.length )
			{
				return this.print ( false, command, command + ': command not found' );
			}
			
			this.start ( true, command );
			
			this.buffer.pipes = pipes;
		}
		catch ( err )
		{
			return this.print ( false, command, err );
		}

		return this.process ();
	}
	
	async process ()
	{
		this._command.current = '';
		
		if ( ! this.buffer.pipes.length )
		{
			return this.end ();
		}

		const cmd = this.buffer.pipes.shift();

		this._command.redirects = cmd.redirects;
		
		const wrapper = cmd.wrapper;
		const command = {
			command   : cmd.command,
			options   : cmd.options,
			args      : cmd.args,
			redirects : cmd.redirects
		};

		// << output.txt
		if ( this._command.redirects.length )
		{
			try
			{
				await this.redirects ( 'export', 'validate' );
				await this.redirects ( 'import' );
			}
			catch ( e )
			{
				this._command.redirects = [];
				return this.end ( e );
			}
		}

		const buffer = this.buffer.flush ();
		
		if ( buffer.length )
		{
			buffer.forEach ( ( buf ) => ( command.args.push ( buf ) ) );
		}
		
		this._command.current = cmd.command;
		
		this.io.grid = this.terminal.grid();

		this._command.pid = this.Runner.prepare (
			wrapper,
			command,
			this.io,
			( m )    => this.end ( m ),
			( m )    => this.err ( m ),
			( r, i ) => this.push   ( r, i ),
			( r, l ) => this.output ( r, l ),
			this._ac.signal
		);

		this.Runner.exec ( this._command.pid );
	}
	
	io =
	{
		name     : 'TERMINAL-NAME',
		shell    : ( v )       => this.system ( v ),
		clear    : ()          => this.StdIO.screen.clear(),
		screen   : ( m, t )    => this.StdIO.screen[ m === 'shadow' ? 'hide':'show' ] ( t || '' ),
		beep     : ( d, p, r ) => this.StdIO.audio.beep ( d, p, r ),
		clack    : () => this.clack (),
		bindKeys : () => 0,
		grid     : {}
	};
	
	system ( arg )
	{
		if ( arg && arg === 'HelpBuilder' )
		{
			return Registry.get.source ( 'HelpBuilder' );
		}
		else if ( arg && arg === 'tool' )
		{
			return Registry.get.tool;
		}
				
		switch ( this._command.current )
		{
		case 'reset':
				( this.log.clear (), this.io.clear () );
			break;
		case 'exit':
				( this.destructor() );
			break;
		case 'history':
				if ( typeof arg === 'undefined' )
				{
					return JSON.parse ( JSON.stringify ( this.log._buffer ) );
				}
				this.log.clear ( arg );
			break;
		case 'install':
				if ( typeof arg === 'undefined' )
				{
					return JSON.parse ( JSON.stringify ( Registry.keywords['@command_available'] ) );
				}
				return Registry.load.command ({
					names: arg.names || [],
					onload : async ( c, r ) =>
					{
						let m;
						try { await Registry.set ( c, r ); } catch (e) { m = e; }
						arg.onload && arg.onload ( c, m );
					},
					oncomplete : () =>
					{
						arg.oncomplete && arg.oncomplete ();
					},
					onerror : ( e ) =>
					{
						arg.onerror && arg.onerror ( e );
					}
				});
			break;
		default:
				
			throw new Stderr ( 'Command not allowed', 1 );
		};
	}
	
	start ( state, command )
	{
		this._command.pid = -1;

		this.StdIO.screen.stage (
				state ? this.terminal.wait_ps : this.terminal.erro_ps,
				command,
				this.terminal.grid ()
			);

		this.terminal.state ( 'busy' );
		
		this.buffer.reset ();
	}

	push ( result, index )
	{
		if ( ! result && ! index )
		{
			return;
		}

		if ( ! index )
		{
			this.buffer.push ( result );
		}
		else if (
			index <= this.buffer.length
			&&
			!! this.buffer.get( this.buffer.length - index )
		) {
			this.buffer.set ( this.buffer.length - index, result );
		}		
	}
	
	output ( result, line )
	{
		if ( !! result || line )
		{
			result = Array.isArray ( result ) ? result : [ result ];
		}
		
		const buffer = result || this.buffer.flush ();

		if ( ! buffer.length )
		{
			return;
		}
		
		this.StdIO.screen.out ( buffer, line );
		
		this.terminal.state ( 'output' );
	}
	
	err ( err )
	{
		if ( this._ac.signal.aborted )
		{
			return;
		}

		this.StdIO.screen.show ();
		
		this.StdIO.screen.lead ( this.terminal.erro_ps );
		
		this.end ( err || null );
	}
	
	async end ( message )
	{
		if ( this._ac.signal.aborted )
		{
			return;
		}
		
		this.StdIO.screen.show ();
		
		if ( !! message )
		{
			this.push ( message );
		}

		if ( this._command.redirects.length )
		{
			try
			{
				await this.redirects ( 'export' );
			}
			catch ( e )
			{
				this._command.redirects = [];
				return this.end ( e );
			}
		}

		if ( this.buffer.pipes.length )
		{
			return this.process ();
		}

		if ( ! (typeof message !== 'undefined' && message === null) )
		{
			this.output ();
		}
		
		this.buffer.reset()
		this._command.reset();
		
		this.terminal.state ( 'wait' );
	}
	
	async redirects ( direction, validate )
	{
		if ( ! this._command.redirects.length ) return;

		let redirects;
		
		if ( direction === 'export' )
		{
			redirects = this._command.redirects
				.filter ( v => [ '2>>&1','2>&1','>>','>' ].includes ( v[0] ) );
		}
		else
		{
			redirects = this._command.redirects
				.filter ( v => [ '<<', '<' ].includes ( v[0] ) );
		}

		if ( ! redirects.length ) return;
		
		if ( validate )
		{
			return redirects.forEach ( ( r ) => this.StdIO.data.define ( r ) );
		}

		////////////////////////

		const onevent = ( perc, e, len ) =>
		{
			if ( perc >= 100 || perc < 0 )
			{
				this.output ( e || null, 1 );

				if ( !! e ) this.output ( ' ' ); // new line
			}
			else if ( perc >= 0 || len )
			{
				this.output ( new Stderr ( 'Progress : ' + ( !! len ? len + 'b' : perc + '%'), 3 ), 1 );
			}
		};
		
		const setBuffer = ( data ) =>
		{
			( Array.isArray ( data ) ? data : [data] ).forEach ( ( content ) =>
			{
				if ( typeof content === 'string' )
				{
					//todo: if is json...
					content.split( /\r?\n/ ).forEach ( ( v ) => this.buffer.push ( v ) );
				}
				else
				{
					this.buffer.push ( content );
				}
			});
		};

		const ansi0 = ( v ) => (
				( typeof v === 'string' )
					? this.StdIO.screen.stripAnsi ( v )
					: v
			);
		
		/////////////////////
		
		let buffer = [];
		let lines  = [];
		
		const withOutput = [ '2>&1', '2>>&1' ];
		
		if ( direction === 'export' )
		{
			lines  = this.StdIO.screen.buffer().map ( ansi0 );
			buffer = this.buffer.flush().map ( ansi0 );
		}

		/////////////////////////////
		
		for ( const redirect of redirects )
		{
			this.output ( ' ' ); // new line

			const content = ( withOutput.includes ( redirect[0] ) )
				? lines.concat ( buffer )
				: buffer;

			if ( direction === 'export' && ! content.length )
			{
				onevent ( -1, new Stderr ( 'Buffer is empty', 3 ) );
				onevent ( 100 );
				continue;
			}

			let data;
			try
			{
				const options = this.StdIO.data.define ( redirect );
				
				this.output ( new Stderr ( `Wait ${options.message}...`, 3 ), 1 );
				
				data = await this.StdIO.data
						.process (
							redirect, content, onevent, options
						);
			}
			catch ( e )
			{
				onevent ( -1 );
				throw e;
			}

			if ( data )
			{
				setBuffer ( data );
			}

			onevent ( 100 );
		};		
	}
	
	commands ( key, value )
	{
		let command = null, err = false;
		
		switch ( key )
		{
		case 'prev':
				if ( this.log.length )
				{
					if ( ! ~this.log.index )
					{
						this.log.draft = value;
						this.log.index = this.log.length - 1;
					}
					else if ( this.log.index > 0 )
					{
						this.log.index--;
					}
					else
					{
						err = true;
					}

					command = this.log.command;
				}
				else 
				{
					err = true;
				}
			break;
		case 'next':
				if ( ~this.log.index )
				{
					if ( this.log.index < this.log.length - 1 )
					{
						this.log.index++;
						command = this.log.command;
					}
					else
					{
						this.log.index = -1;
						command = this.log.draft;
					}
				}
				else
				{
					err = true;
				}
			break;
		case 'find':
				if ( value )
				{
					//const last = value.match(/\s$/);
					
					const found = Registry.get.source ( 'HelpBuilder' ).find ( value.trim() );

					if ( found.length === 1 )
					{
						command = found[0] + ' ';
					}
					else if ( found.length )
					{
						const cols = (this.terminal.grid().cols - 2);
						const indent = '  ';
						
						const result = [];
						
						found.forEach ( ( v, i ) => 
						{
							if ( ! i  )
							{
								result.push ( v );
							}
							else if (
								result [ result.length - 1 ].length + v.length + indent.length >= cols
							) {
								result.push ( v );
							}
							else
							{
								result [ result.length - 1 ] += indent + v;
							}
						});
						
						this.pprint ( true, value, result );

						command = value;
					}
				}
				else
				{
					err = true;
				}
			break;
		default:
		}
		
		return { command, err };
	}
});