
/**
 * Less for Terminal Commands
 * 
 * @type <command>
 */

Registry.put ( class Command_less extends Registry.Command
{
	static schema =
	{
		name          : 'less',
		description   : 'Display input',
		help          : 'Use Cursor Keys, Home, End, PgUp, PgDn, F - find',
		multipleFirstArg : true,
		options: {
			"no-scrollbar" : { type: "boolean", description: "Disable scrollbar" }
		},
		args: [
			{ name: 'input' }
		],
		tools : [ 'input', 'text' ]
	};
	
	listener ( e )
	{
		const ekey = e.key.toLowerCase();
		switch ( ekey )
		{
			case 'home':
					this.curr = 0;
				break;
			case 'end':
					this.curr = this.lines.length +1;
				break;
			case 'arrowup':
					if ( this.tool.input.active && this.tool.input.rows > 1 ) 
					{
						return this.tool.input.handler ( e, ekey );
					}
					this.curr--;
				break;
			case 'arrowdown':
					if ( this.tool.input.active && this.tool.input.rows > 1 ) 
					{
						return this.tool.input.handler ( e, ekey );
					}
					this.curr++;
				break;
			case 'pageup':
					this.curr -= this.terminal.grid.rows - 1 - (this.tool.input.active ? this.tool.input.rows : 0);
				break;
			case 'pagedown':
					this.curr += this.terminal.grid.rows - 1 - (this.tool.input.active ? this.tool.input.rows : 0);
				break;
			default:
					if ( this.tool.input.active )
					{
						return this.tool.input.handler ( e, ekey );
					}
					
					switch ( e.keyCode )
					{
						case 70: // f
								this.tool.input.start ( (v, e) => this.findExec (v, e), 'find>' );
							break;
						default:
							return;
					}
		}
		
		this.out();
	}
	
	findIndex = 0;
	findLast  = '';
	
	findExec ( value, inputEnd )
	{
		value = value.toLowerCase ().trim();

		if ( !! inputEnd )
		{
			this.out();
		}
		else if ( ! value.length )
		{
			this.tool.input.clear ();
			
			this.findLast  = '';
			this.findIndex = 0;
			this.findClear();
			this.out();
		}
		else
		{
			this.findValue ( value );
		}
	}
	
	findValue ( value )
	{
		if ( this.findLast !== value )
		{
			this.findClear ();
			this.findIndex = 0;
			this.tool.input.result ( '[]' );
		}
		else if ( this.findIndex < this.lines.length )
		{
			this.findIndex++;
			if ( this.findIndex >= this.lines.length )
			{
				this.findClear ();
				this.findIndex = 0;
			}
		}
		
		value = value.toLowerCase();
		this.findLast = value;
		
		let found = -1;
		let count = 0;
		
		for ( let i = this.findIndex; i < this.lines.length; i++ )
		{
			let str = this.lines[i].toLowerCase();
			let ind = str.indexOf ( value );
			
			if ( ! ~ind ) continue;
			if ( ! ~found ) found = i;
			if ( this.findIndex ) continue;
			
			let hglt = '';
			
			while ( ~ind )
			{
				count++;
				
				hglt = this.lines[i].slice ( 0, ind )
					 + this.ansiV ( this.lines[i].slice ( ind, ind + value.length ) )
					 + this.lines[i].slice ( ind + value.length );
				
				ind = str.indexOf ( value, ind + value.length );
			}
			this.lines[i] = hglt;

		}
		if ( count )
		{
			this.tool.input.result ( '[' + count + ']' );
		}

		if ( ~found )
		{
			this.curr = this.findIndex = found;
		}
		else
		{
			if ( ! this.findIndex )
			{
				this.findLast = '';
			}
			this.curr = this.findIndex;
		}
		
		this.out();
	}
	
	findClear ()
	{
		for ( let i = 0; i < this.lines.length; i++ )
		{
			this.lines[i] = this.ansi0 ( this.lines[i], 'v' );
		}
	}
	
	lines = [];
	curr  = 0;
	noScrollbar = false;
	
	checkCurr ()
	{
		if ( this.curr < 0 )
		{
			this.terminal.clack();
			this.curr = 0;
		}
		
		let shift = 1 + ( ! this.tool.input.active  ? 0 : this.tool.input.rows );
		
		if ( this.curr > ( (this.lines.length - this.terminal.grid.rows) + shift)  )
		{
			this.terminal.clack();
			this.curr = ( (this.lines.length - this.terminal.grid.rows) + shift);
		}
	}
	
	out ()
	{
		this.checkCurr();
		
		const scrollbar = this.tool.text.scrollbar (
				this.lines.length,
				this.curr,
				this.tool.input.active ? this.tool.input.rows : 0
			);

		this.tool.text.fprint (
			( i ) => ( this.lines[ i ] || '' ),
			this.curr,
			0,
			this.tool.input.active ? this.tool.input.rows : 0,
			this.noScrollbar ? null : scrollbar
		);
	}
	
	pushItem ( item )
	{
		const len = this.terminal.grid.cols - ( this.noScrollbar ? 0 : 2 );
		
		this.tool.text.split ( this.tool.text.clean ( item ), len )
			.forEach ( ( v ) => this.lines.push ( v ) );
	}

	main ()
	{
		// do-something
		
		if ( ! this.cmd.args.length )
		{
			return this.stop ( new Stderr ( 'Empty buffer', 3 ) );
		}
		
		this.noScrollbar = !! this.cmd.options['no-scrollbar'];

		this.cmd.args.forEach ( ( item ) =>
		{
			if ( typeof item === 'string' )
			{
				this.tool.text.splitJson ( item ).forEach ( ( j ) => this.pushItem ( j ) );
			}
			else
			{
				this.lines.push ( item );
			}
		});

		if ( this.lines.length < this.terminal.grid.rows )
		{
			while ( this.lines.length < this.terminal.grid.rows -1 )
			{
				this.lines.push ( ' ' );
			}
			this.noScrollbar = true;
		}
		
		this.bindKeys();
		
		this.terminal.screen ( 'shadow' );
		this.terminal.clear ();
		this.tool.text.cls ();
		
		this.out ( );
	}
});
