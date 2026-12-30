
/* 
 * Tool User Input for Terminal Command
 * 
 * @author me 2026
 */

Registry.put ( class Tool_input
{
	static tool = 'input';
	
	/**
	 * @var Command
	 */
	parent; 
	
	callback;
	
	active = false;
	
	maxLen = 80;
	
	input  = [''];
	res    = [''];
	ps     = '-->';
	line   = 1;
	rows   = 1;
	
	indentps  = true; // todo: calc cursor pos for false
	indentres = true;
	
	crd    = {
		ps  : { x: 0,  y: -1, w: 'len', h: 1 },
		cur : { x: 0,  y: 0,  w: 1,     h: 1 },
		res : { x: -1, y: -1, w: 'len', h: 1 }
	};
	
	constructor ( parent )
	{
		this.parent = parent;
		
		this.ansi0 = this.parent.ansi0;
		this.terminal  = this.parent.terminal;
	}
	
	destructor ()
	{
		this.parent   =
		this.ansi0    =
		this.terminal = null;
	}

	
	start ( callback, ps, initial, maxLen )
	{
		this.active = true;
		
		this.crd    = {
			ps  : { x: 0,  y: -1, w: 0, h: 1 },
			cur : { x: 0,  y: 0,  w: 1, h: 1 },
			res : { x: -1, y: -1, w: 0, h: 1 }
		};
		
		this.input = [ initial || '' ];
		
		this.prompt ( ps || this.ps );
		this.result ('');

		this.callback = callback;

		if ( !! maxLen )
		{
			this.maxLen = maxLen;
		}
		
		this.print();
	}
	
	nope ()
	{
		this.print();
		this.terminal.clack();
	}
	
	clear ()
	{
		this.input = [''];
		this.curpos ();
		this.result ('');
		this.nope ();
	}
	
	prompt ( ps )
	{
		this.ps = ps.trim() + ' ';
		this.crd.ps.w = this.ansi0 ( this.ps ).length;
	}
	
	result ( res )
	{
		const rows = res.split("\n");
		
		this.res = rows;
		
		this.rows = Math.max( rows.length, this.rows );
		this.crd.res.h = rows.length;
		
		this.recalc ();
	}
	
	end ( space )
	{
		this.active = false;
		
		space = ( typeof space === 'undefined' ) ? ' ' : space;
		
		for ( let i = 0; i < this.rows; i++ )
		{
			this.parent.print ( space, this.line + i );
		}
	}
	
	handler ( e )
	{
		const ekey = e.key.toLowerCase();
		if (
			! this.active
			||
			[ 'control', 'shift', 'alt', 'meta' ].includes ( ekey )
		) {
			return;
		}
		
		// navigation
		if ( this.navigation ( e, ekey ) )
		{
			this.print();
			return this.terminal.clack();
		}
		
		let k = e.which;
		
		if ( ! this.printingKeys ( k, ekey ) )
		{
			return;
		}
		
		this.terminal.clack();
		
		// enter
		if ( k === 13 )
		{
			if ( [ ':q', '!q' ].includes ( this.input.join('') ) )
			{
				this.end ();
				this.callback ( '', true );
			}
			else
			{
				this.callback ( this.input.join('') );
			}
		}
		// backspace
		else if ( k === 8 )
		{
						
			if ( this.crd.cur.x > 0 )
			{
				this.input[this.crd.cur.y] = 
					this.input[this.crd.cur.y].slice (0, this.crd.cur.x - 1 )
					+ this.input[this.crd.cur.y].slice ( this.crd.cur.x );

				this.crd.cur.x--;
			}
			else
			{
				//todo: far-left position...
			}
		}
		// delete
		else if ( ekey === 'delete' /*k === 46*/ )
		{
			this.input[this.crd.cur.y] = 
					this.input[this.crd.cur.y].slice (0, this.crd.cur.x )
					+ this.input[this.crd.cur.y].slice ( this.crd.cur.x + 1 );
			
				//todo: far-right position...
		}
		// keys
		else if ( ekey.length <3 )
		{
			if ( this.input.join('').length <= this.maxLen )
			{
				let input = this.input[ this.crd.cur.y ] || '';

				if ( this.crd.cur.x < input.length )
				{
					input = input.slice ( 0, this.crd.cur.x )
						+ e.key
						+ input.slice ( this.crd.cur.x );
				}
				else
				{
					input += e.key;
				}

				this.crd.cur.x++;
				this.input[ this.crd.cur.y ] = input;
			}
		}

		this.curpos ();
		this.recalc ();
		
		this.print();
	}
	
	printingKeys ( code, ekey )
	{
		return (
			code === 8                      // bksp
			||
			code === 13                     // ent
			||
			code === 32                     // space
			||
			( code === 46 )                 // del
			||
			( code >= 48 && code <= 90 )    // ascii
			||
			( code >= 96 && code <= 111 )   // numpad
			||
			( code >= 146 /*&& k <= 222*/ ) // symb
			||
			( ekey && '!"\'#$%^&*()-=_+,./\\[]|{}<>~'.includes ( ekey ) )
		);
	}
	
	navigation ( e, ekey )
	{
		switch ( ekey )
		{
			case 'arrowup':
					this.crd.cur.y--;
				break;
			case 'arrowdown':
					this.crd.cur.y++;
				break;
			case 'arrowleft':
					this.crd.cur.x--;
				break;
			case 'arrowright':
					this.crd.cur.x++;
				break;
			default:
				return false;
		}
		
		this.curpos ();
		
		return true;
	}
	
	curpos ()
	{		
		if ( this.crd.cur.y < 0 )
		{
			this.crd.cur.x = 0;
			this.crd.cur.y = 0;
		}
		if ( this.crd.cur.x < 0 )
		{
			if ( this.crd.cur.y > 0 )
			{
				this.crd.cur.y--;
				this.crd.cur.x = this.input[ this.crd.cur.y ].length;
			}
			else
			{
				this.crd.cur.x = 0;
			}
		}
		if ( this.crd.cur.y >= this.input.length )
		{
			this.crd.cur.y = this.input.length - 1;
			this.crd.cur.x = this.input[ this.crd.cur.y ].length;
		}
		if ( this.crd.cur.x > this.input[ this.crd.cur.y ].length )
		{
			if ( this.crd.cur.y === this.input.length -1 )
			{
				this.crd.cur.x = this.input[ this.crd.cur.y ].length; // -1
			}
			else
			{
				this.crd.cur.y++;
				this.crd.cur.x = 0;
			}
		}
	}
		
	indent ( spec, force )
	{
		let len = 0;
		
		if ( spec === 'ps' )
		{
			len = ( this.indentps || !! force )
				? this.crd.ps.w
				: 0;
		}
		else if ( this.indentres || !! force )
		{
			this.res.forEach ( ( v ) =>
			{
				v = this.ansi0 ( v || '' );
				len = ( v.length > len ) ? v.length : len;
			});
		}
		
		return this.parent.indent ( len + 1 );
	}
	
	print ()
	{
		if ( ! this.active )
		{
			return;
		}
		
		const cols = this.terminal.grid.cols;
		const rows = this.terminal.grid.rows;
		let line = this.line;
		
		if ( line + this.rows > rows )
		{
			line = rows - this.rows;
		}
		
		for ( let i = 0; i < this.rows; i++ )
		{
			// todo: this.crd : position: ps, res
			
			let len = this.ansi0 ( this.res[i] || this.indent('res') ).length;
			let input = this.input[i] || '';
			let indent;

			len += i ? this.indent('ps').length : this.crd.ps.w;

			if ( this.crd.cur.y === i )
			{
				if ( this.crd.cur.x < input.length )
				{
					input = input.slice ( 0, this.crd.cur.x )
						+ this.parent.ansiV ( input.slice ( this.crd.cur.x, this.crd.cur.x + 1 ) )
						+ input.slice ( this.crd.cur.x + 1 );
				}
				else
				{
					input += this.parent.ansiV (' ');
				}
			}
			
			indent = this.parent.indent (
					(cols - (len + this.ansi0 ( input ).length)) + 1
				);
			
			this.parent.print(
				( i ? this.indent('ps') : this.ps )
				+ input
				+ indent + ( this.res[i] || this.indent('res') ),
				line + ( this.rows - (i + 1) )
			);
		}
	}
	
	recalc ()
	{
		if ( ! this.active )
		{
			return;
		}
		
		const cols = this.terminal.grid.cols;
		let old = this.rows;
		const inp = [];
		
		// save cursor position
		let pos = 0;
		for ( let i = 0; i < this.rows; i++ )
		{
			if ( i === this.crd.cur.y )
			{
				pos += this.crd.cur.x;
				break;
			}
			pos += this.input[i].length;
		}
		
		let input = this.input.join ('');
		let ind = 0; 
		while ( input.length )
		{
			const len = this.ansi0 (
				( ind ? this.indent('ps') : this.ps )
				+ ( this.indent('res') || this.res[ind] || '' )
			).length + 1;
			
			if ( ( len + input.length ) > cols  )
			{
				inp.push ( input.slice ( 0, cols - len ) );
			}
			else
			{
				inp.push ( input );
				break;
			}
			
			input = input.slice ( cols - len );
			ind++;
		}

		// restore cursor position
		this.crd.cur.y = this.crd.cur.x = 0;
		for ( let i = 0; i < inp.length; i++ )
		{
			if ( pos <= inp[i].length )
			{
				this.crd.cur.x = pos;
				break;
			}
			pos -= inp[i].length;
			this.crd.cur.y++;
		}

		if ( ! inp.length || ! inp[0].length )
		{
			inp[0] = '';
		}
		this.input = inp;
		this.rows = Math.max ( this.input.length, this.res.length );
		
		if ( this.rows < old )
		{
			const rows = this.terminal.grid.rows;
			let line = this.line;

			if ( line + old > rows )
			{
				line = rows - old;
				old = 1;
			}
			this.parent.print ( ' ', line + ( old - 1 ) );
		}
	}
});