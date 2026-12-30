
// wrapper
Registry.putWrapper ( () => class extends Registry.Command
{
	static id = 'CommandWrapper';
	
	static WRAPPER = true;

	constructor ( ...args )
	{
		super ( ...args );
	}
	
	before ()
	{
		
	}
	
	after ()
	{
		
	}
});

/**
 * Base class for Terminal Commands
 * 
 * @type <Template>
 */

Registry.putCommand ( class Command
{
	static id = 'Command';
	
	AbortController = new AbortController();

	get signal ()
	{
		return this.AbortController.signal;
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
						once   : true
						/*signal : this.AbortController.signal*/
					}
			);
		}

		this.terminal = terminal;
	}

	destructor ()
	{
		if ( this.AbortController.signal.aborted )
		{
			return;
		}

		this.AbortController.abort ();
		
		if ( this.timer )
		{
			clearTimeout  ( this.timer );
			clearInterval ( this.timer );
		}
		
		const tools = Object.keys ( this.tool );
		
		if ( tools.length )
		{
			for ( let i = 0; i < tools.length; i++ )
			{
				this.tool[ tools[i] ].destructor();
				
				this.tool[ tools[i] ].parent = null;
				this.tool[ tools[i] ] = null;

				delete this.tool[ tools[i] ];
			}
		}
		
		if ( this.running )
		{
			this.err ( new Stderr ( 'Break into program', 1, 1 ) );
		}
	}
	
	include ( tool )
	{
		if ( ! this.terminal.shell ( 'tool' )( tool ) )
		{
			throw new Stderr ( `Tool '${tool}' not installed`, 3 );
		}
		
		const ToolRef = this.terminal.shell ( 'tool' )( tool );
		
		this.tool[ tool ] = new ToolRef ( this );
	}
	
	bindKeys ()
	{
		this.terminal.bindKeys (
				( e ) => this.listener ( e.detail ),
				{
					signal: this.AbortController.signal
				}
		);
	}

	listener ( e )
	{
		// key handler
	}
	
	escape ( sigterm )
	{
		this.stop ( new Stderr ( 'Exit', 3, sigterm ) );
	}
	
	
	stop ( result )
	{
		this.running = false;
		this.resolve ( result );
	}
	
	err ( error )
	{
		this.running = false;
		this.reject ( error );
	}
	
	buffer ( data, index )
	{
		if ( this.running )
		{
			this.buff ( data, index );
		}
	}
	
	print ( line, index )
	{
		if ( this.running )
		{
			this.output ( line, index );
		}
	}
	
	ansi ( text, tag, off )
	{
		const map = {
			i : [ '\x1B[3m', '\x1B[23m' ], // italic
			u : [ '\x1B[4m', '\x1B[24m' ], // underline
			v : [ '\x1B[7m', '\x1B[27m' ], // inverted
			b : [ '\x1B[1m', '\x1B[22m' ], // bold
			s : [ '\x1B[9m', '\x1B[29m' ], // strike
			d : [ '\x1B[2m', '\x1B[22m' ], // dim
			f : [ '\x1B[51m','\x1B[54m' ], // framed
			sup:[ '\x1B[73m','\x1B[75m' ], // super
			sub:[ '\x1B[74m','\x1B[75m' ], // sub
			emj:[ '\x1B[11m','\x1B[10m' ], // wrap emoji
			sym:[ '\x1B[12m','\x1B[10m' ]  // wrap sym
		};
		
		if ( !! off )
		{
			const re = ( v ) => v.replace('\x1B','\\x1B').replace('[','\\[');
			
			const re1 = new RegExp ( re ( map[tag][0] ), 'g' );
			const re2 = new RegExp ( re ( map[tag][1] ), 'g' );
			
			return (text||'').replace ( re1, '' ).replace ( re2, '' );
		}
		
		return map[tag][0] + (text||'') + map[tag][1];
	}
	ansiI ( text ) { return this.ansi ( text, 'i' ); }
	ansiU ( text ) { return this.ansi ( text, 'u' ); }
	ansiV ( text ) { return this.ansi ( text, 'v' ); }
	ansiB ( text ) { return this.ansi ( text, 'b' ); }
	ansiS ( text ) { return this.ansi ( text, 's' ); }
	ansiD ( text ) { return this.ansi ( text, 'd' ); }
	ansiF ( text ) { return this.ansi ( text, 'f' ); }
	ansiEmj ( text ) { return this.ansi ( text, 'emj' ); }
	ansiSym ( text ) { return this.ansi ( text, 'sym' ); }
	ansi0 ( text, tag )
	{
		return !! tag 
			? this.ansi ( (text||''), tag, true )
			: (text||'').replace ( /\x1b\[[0-9;]*m/g, '' )
		;
	}
	
	indent ( len, space )
	{
		space = space || ' ';

		return ( len > 0 ) ? new Array ( len ).join( space ) : '';
	}
	
	tool = {};

	terminal;
	
	running  = false;
	timer    = null;
	
	resolve  = null;
	reject   = null;
	buff     = null;
	output   = null;

	cmd      = {};
	
	run ( cmd, buff, resolve, reject, output )
	{
		this.running = true;
		
		this.resolve = resolve;
		this.reject  = reject;
		this.buff    = buff;
		this.output  = output;
		this.cmd     = cmd;
		
		if (
			this.cmd.options.hasOwnProperty ( 'help' )
			&&
			this.cmd.options.help
			&&
			(
				! this.constructor.schema.options
				||
				! this.constructor.schema.options.hasOwnProperty ( 'help' )
			)
		) {
			const HelpBuilder = this.terminal.shell ( 'HelpBuilder' );

			const help = HelpBuilder.format (
					HelpBuilder.one ( this.constructor.schema.name ),
					this.terminal.grid.tabSize || 4,
					this.terminal.grid.cols
				);

			help.forEach ( ( item ) => this.buffer ( item ) );
			
			return this.stop ();
		}
		
		if (
			this.constructor.schema.hasOwnProperty ( 'tools' )
			&&
			this.constructor.schema.tools.length
		) {
			this.constructor.schema.tools.forEach ( tool =>
			{
				this.include ( tool );
			});
		}
		
		this.main ();
	}
	
	main ()
	{
		// do something...
	}
});