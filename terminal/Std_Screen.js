
/**
 * Std_Screen for StdIO Terminal Shell
 * 
 * @author me 2026
 */

Registry.put ( class Std_Screen
{
	static id = 'Std_Screen';

	mode    = 'standart|shadow';
	
	_window = null; // terminal.elms.stdout
	_buffer = [];
	_lead   = '';
	_tail   = '';

	_shadow = document.createDocumentFragment();
	_cache  = [];
	_head   = 'terminal-name';
	_label  = '';
	
	_grid;
	
	constructor ( tname, signal )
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
				{ once   : true }
			);
		}
		
		this._head = tname;
	}
	
	destructor ()
	{
		this._window =
		this._shadow =
		this._buffer =
		this._cache  = null;
	}

	set ( elm )
	{
		this._window = elm;
	};

	stage ( lead, tail, grid )
	{
		this.reset ();

		this._lead = lead;
		this._tail = tail;
		
		if ( !! grid )
		{
			this._grid = grid;
		}
	};

	reset ()
	{
		this._buffer = [];
		this._cache  = [];
		this.mode    = '';

		while ( this._shadow.firstChild )
		{
			this._shadow.removeChild ( this._shadow.firstChild );
		}
		this._label  = '';
	};

	clear ()
	{
		if ( this.mode === 'shadow' )
		{
			this._window.innerHTML = '';
			//this._cache = [];
			this._buffer = [];
		}
		else
		{
			this._window.innerHTML = '<name>' + this._head + '</name>';
			this._buffer = [];
		}
	};

	buffer ()
	{			
		return this._buffer.map ( ( line, ind ) => ( ind && line.textContent ) );
	};

	head ()
	{
		if ( this._buffer.length )
		{
			return;
		}

		const html = ( this.mode === 'shadow' )
			? '<name>' + this._head + '</name>: '
			: '<exec>' + this._lead + '</exec>'
		;
		const text = ( this.mode === 'shadow' )
			? this._label
			: this._tail
		;

		this.line ( 0, text, html );
	};

	lead ( lead, tail )
	{
		this._lead = lead || this._lead;
		this._tail = tail || this._tail;

		if ( this._buffer.length )
		{
			this.line ( 0, this._tail, '<exec>' + this._lead + '</exec>', true );
		}
	};

	line ( index, text, html, lead )
	{
		const line = document.createElement ( 'div' );
		const ind  = lead ? index : this._buffer.length - index;

		line.textContent = ( text || '' );
		line.innerHTML   = this.ansi ( ( html || '' ) + line.innerHTML );

		if (
			(
				( !! lead && index === 0 )
				||
				( index > 0 && index < this._buffer.length )
			)
			&&
			!! this._buffer [ ind ]
		) {
			this._window.replaceChild ( line, this._buffer [ ind ] );
			this._buffer [ ind ] = line;
		}
		else
		{
			this._window.appendChild ( line );
			this._buffer.push ( line );
		}
	};

	out ( texts, index )
	{
		this.head ();

		index = parseInt ( index || 0 ) || 0;

		texts.forEach ( ( text ) =>
		{
			this.line ( index--, text );
		});
	};

	hide ( label )
	{
		while ( this._window.firstChild )
		{
			this._shadow.appendChild ( this._window.firstChild );
		}

		this._cache  = this._buffer;

		this._buffer = [];

		this._label  = label || this._tail;
		this.mode    = 'shadow';

		if ( this._grid )
		{
			const shift = 2;
			const sep   = '……';
			
			if ( (( this._head + this._label ).length + shift ) >= this._grid.cols )
			{
				// label + ... + last word label
				const len  = this._grid.cols - (this._head.length + shift + sep.length) - 1;
				const half = parseInt ( len / 2 );
				
				this._label = this._label.slice ( 0, half ) + sep + this._label.slice ( -(half-1) );
			}
		}

	};

	show ()
	{
		if ( this.mode === 'shadow' )
		{
			this._window.innerHTML = '';
			this._window.appendChild ( this._shadow );

			this._buffer = this._cache;
		}

		this._cache = [];
		this.mode    = 'standart';
	};

	stripAnsi ( str )
	{
		return str.replace ( /\x1b\[[0-9;]*m/ig, '' );
	}
	
	ansi ( str )
	{
		if ( ! str.includes('\x1B') )
		{
			return str;
		}

		// \x1B[7m  \x1B[27m \x1B[0m
		const map = {
			1  : { tag: "esc-b", opened: true  },
			2  : { tag: "esc-d", opened: true  },
			3  : { tag: "esc-i", opened: true  },
			4  : { tag: "esc-u", opened: true  },
			7  : { tag: "esc-v", opened: true  },
			9  : { tag: "esc-s", opened: true  },
			11 : { tag: "esc-emj", opened: true  },
			12 : { tag: "esc-sym", opened: true  },
			51 : { tag: "esc-f", opened: true  },
			73 : { tag: "sup", opened: true  },
			74 : { tag: "sub", opened: true  },
			//34 : { tag: "esc-blu", opened: true  }, // todo:
			22 : { tags: ["esc-b","esc-d"], opened: false },
			23 : { tags: ["esc-i"], opened: false },
			24 : { tags: ["esc-u"], opened: false },
			27 : { tags: ["esc-v"], opened: false },
			29 : { tags: ["esc-s"], opened: false },
			10 : { tags: ["esc-emj","esc-sym"], opened: false },
			54 : { tags: ["esc-f"], opened: false },
			75 : { tags: ["sup","sub"], opened: false }
			//39 : { tags: ["esc-blu"], opened: false } // todo:
		};
		const opened = [];
		const out = [];

		const close = ( tag ) => {

			while (
				opened.length
				&&
				(
					! tag
					||
					( tag && opened.includes( tag ) )
				)
			) {
				out.push ( `</${opened.pop()}>` );
			}
		};
		const tag = ( code ) => {

			code = Number ( code );
			
			if ( code === 0 )
			{
				close ( null );
			}

			if ( ! map[code] )
			{
				return;
			}

			if ( map[code].opened )
			{
				out.push ( `<${map[code].tag}>` );
				opened.push ( map[code].tag );
			}
			else
			{
				map[code].tags.map ( ( t ) => 
				{
					if ( opened.includes( t ) )
					{
						close ( t );
					}
				});
			}
		};

		const esc = '\x1B';
		const len = str.length;
		let i = 0;

		while ( i < len )
		{
			if ( str[i] !== esc )
			{
				const start = i;
				while ( i < len && str[i] !== esc ) i++;
				out.push ( str.slice ( start, i ) );
				continue;
			}

			// \x1B
			if ( i+1 >= len || str [ i+1 ] !== '[' )
			{
				out.push ( '␛' ); // &#9243;
				i++;
				continue;
			}

			// \x1B[...
			let j = i + 2;
			while ( j < len && str[j] !== 'm' ) 
			{
				const c = str.charCodeAt (j);
				if ( ! ( c === 59 || c >= 48 && c <= 57 ) ) break;
				j++;
			}

			// \x1B[<not supported>
			if ( j >= len || str[j] !== 'm' )
			{
				out.push ( '␛' ); // &#9243;
				i++;
				continue;
			}

			// \x1B[...m
			const params = str.slice ( i+2, j ).split(';');

			params.map ( tag );

			i = j + 1;
			continue;
		}

		close ( null );

		return out.join('');
	}
});