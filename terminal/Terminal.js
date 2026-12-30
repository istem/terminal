
/** 
 * Terminal for Tools
 * 
 * @author me 2026
 */

class Terminal
{
	static id = 'Terminal';
	
	static NAME = 'РАДИО-86РК';
	static WAIT_PS  = '-->';
	static ERRO_PS  = '?->';
	static BUSY_PS  = '<--';
	
	clickclack = false;
	
	Shell;
	
	_ac = new AbortController();
	
	elms =
	{
		root     : null,
		terminal : null,
		stdin    : null,
		cursor   : null,
		stdout   : null,
		command  : null,
		ps       : null
	};
	
	_ondestruct = () => 0;
	
	constructor ( selector, intro, ondestruct )
	{
		if ( typeof ondestruct === 'function' )
		{
			this._ondestruct = ondestruct;
		}
		
		this.init ( selector, intro || null );
		
		this._ac.signal.addEventListener (
				'abort',
				( e ) => this.destructor ( e || this._ac.signal.reason ),
				{ once   : true }
			);
	}
	
	destructor ( e )
	{
		if ( this._ac.signal.aborted )
		{
			return;
		}

		this._ac.abort ();
		
		this.elms.root.innerHTML = '';
		
		this.elms =
		{
			root     : null,
			terminal : null,
			stdin    : null,
			cursor   : null,
			stdout   : null,
			command  : null,
			ps       : null
		};
		
		this.elms    =
		this.Shell   = null;
		
		this._ondestruct();
		this._ondestruct = null;
		
		console.log ( Terminal.NAME + ' closed' );
	}
	
	destroy ( e )
	{
		this.destructor ();
	}
	
	init ( selector, intro )
	{
		if ( this._ac.signal.aborted )
		{
			return;
		}
		
		if ( this.elms.root )
		{
			throw new Stderr ( 'Terminal already inited', 0 );
		}
		
		this.elms.root = document.querySelector ( selector );
		
		if ( ! this.elms.root )
		{
			return setTimeout( () => this.init ( selector, intro ), 100 );
		}
		
		this.elms.root.innerHTML = ''
			+ '<terminal>'
				+ '<stdout>'
					+ '<name>' + Terminal.NAME + '</name>'
					+ ( !! intro ? '<div>' + intro + '</div>' : '' )
				+ '</stdout>'
				+ '<prompt>'
					+ '<ps>' + Terminal.WAIT_PS + '</ps>'
					+ '<line>'
						+ '<stdin'
							//+ ' contenteditable="plaintext-only"'
							+ ' contenteditable="true"'
							+ ' spellcheck="false"'
							+ ' autocorrect="off"'
							+ ' autocapitalize="off"'
							+ ' writingsuggestions="false"'
							+ ' translate="no">'
						+ '</stdin>'
						+ '<cursor></cursor>'
					+ '</line>'
				+ '</prompt>'
			+ '</terminal>';
		
		const $ = (v) => this.elms.root.querySelector(v);
		
		this.elms.terminal = $ ( 'terminal' );
		this.elms.stdout   = $ ( 'stdout' );
		this.elms.stdin    = $ ( 'stdin' );
		this.elms.cursor   = $ ( 'cursor' );
		this.elms.ps       = $ ( 'ps' );
		this.elms.command  = $ ( 'line' );
	
		this.elms.root.addEventListener ( 'click', () =>
			{
				if ( ! window.getSelection().toString().length )
				{
					this.elms.stdin.focus();
					this.cursorEnd ();
				}
			}, { signal : this._ac.signal });
		
		document.addEventListener ( 'selectionchange', () =>
			{
				if ( document.activeElement === this.elms.stdin )
				{
					this.frame();
				}
			}, { signal : this._ac.signal });
		
		this.elms.stdin.addEventListener (
				'input',
				() => this.frame(),
				{ signal : this._ac.signal }
			);
		this.elms.stdin.addEventListener (
				'keydown',
				( e ) => this.keydown ( e ),
				{ signal : this._ac.signal }
			);
		this.elms.stdin.addEventListener (
				'blur',
				() => this.elms.terminal.classList.add ( 'blur' ),
				{ signal : this._ac.signal }
			);
		this.elms.stdin.addEventListener (
				'focus',
				() => this.frame(),
				{ signal : this._ac.signal }
			);
		this.elms.stdin.addEventListener (
				'beforeinput',
				( e ) => this.fakeInput ( e ),
				{ signal : this._ac.signal }
			);
		try
		{
			this.elms.stdin.contentEditable = 'plaintext-only';
		}
		catch ( e ) { }

		if ( this.elms.stdin.contentEditable !== 'plaintext-only' )
		{
			this.elms.stdin.contentEditable = 'true';
			this.elms.stdin.addEventListener (
				'paste',
				( e ) => this.paste ( e ),
				{ signal : this._ac.signal }
			);
		}
		
		this.activate ();

		this.elms.stdin.focus();
	}
	
	activate ()
	{
		if ( ! Registry.has.source ( 'Shell' ) || this._ac.signal.aborted )
		{
			return;
		}

		this.Shell = new (Registry.get.source ( 'Shell' )) (
			this._ac.signal,
			{
				name    : Terminal.NAME,
				wait_ps : Terminal.WAIT_PS,
				erro_ps : Terminal.ERRO_PS,
				busy_ps : Terminal.BUSY_PS,
				
				stdout  : this.elms.stdout,
				
				bind    : ( f, o ) => this.elms.root.addEventListener ( 'terminal-keydown', f, o ),
				destroy : () => this.destructor (),
				grid    : () => this.gridSize (),
				state   : ( s, v ) => this.state ( s, v )
			},
		);
	}
	
	state ( state, value )
	{
		const t = this.elms.terminal;
		
		switch ( state )
		{
		case 'busy':
				t.classList.add ( 'busy' );
				this.elms.ps.innerHTML = Terminal.BUSY_PS;
			break;
		case 'output':
				t.classList.add ( 'output' );
				this.elms.ps.innerHTML = '';
				this.elms.stdin.textContent = '';

				if ( ( t.parentNode.scrollTop + t.parentNode.offsetHeight ) > ( t.offsetHeight - 80 ) )
				{
					t.parentNode.scrollTop = t.offsetHeight + 10;
				}
			break;
		case 'wait':
				this.elms.ps.innerHTML = Terminal.WAIT_PS;
				t.classList.remove ( 'busy', 'output' );
				this.elms.stdin.textContent = value || '';
				this.cursorEnd ();
			break;
		}
	}
	
	focus ()
	{
		this.elms.stdin.focus();
	}
	
	_frame = null;
	frame ()
	{
		if ( this._frame )
		{
			cancelAnimationFrame ( this._frame );
		}
		if ( this._ac.signal.aborted )
		{
			return;
		}
		this._frame = requestAnimationFrame ( () => ! this._ac.signal.aborted && this.cursor() );
	}
	
	paste ( e )
	{
		e.preventDefault ();
		const text = ( e.clipboardData || window.clipboardData ).getData ( 'text/plain' ).replace( /\r?\n/g, ' ' );
		
		const sel = window.getSelection();
		if ( sel.rangeCount )
		{
			const range = sel.getRangeAt(0);
			range.deleteContents();

			const textNode = document.createTextNode ( text );
			range.insertNode ( textNode );

			range.setStartAfter ( textNode );
			range.collapse ( true );

			sel.removeAllRanges();
			sel.addRange ( range );
		}
		
		this.cursor();
	}
	
	fakeInput ( e )
	{
		if ( this._realKeydown ) return;

		if ( e.inputType !== 'insertCompositionText' )
		{
			//e.preventDefault ();
		}

		if ( e.inputType === 'insertText' && e.data )
		{
			for ( const char of e.data )
			{
				this.fakeKeydown ( char );
			}
		}
		else if ( e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph' )
		{
			//this.fakeKeydown ('Enter'); // not need
		}
		else if ( e.inputType === 'deleteContentBackward' )
		{
			this.fakeKeydown ( 'Backspace' );
		}
		else if ( e.type === 'deleteContentForward' )
		{
			this.fakeKeydown ( 'Delete' );
		}
//		// для event === input
//		// Android = автозамена
//		//if ( !isblocked ) {prevText = editor.textContent; return;}
//		const currentText = editor.textContent;
//		if ( currentText.length > prevText.length )
//		{
//			const added = currentText.slice(prevText.length);
//			for ( const char of added )
//			{
//				this.fakeKeydown ( char );
//			}
//		}
//		else if ( currentText.length < prevText.length )
//		{
//			this.fakeKeydown ( 'Backspace' );
//		}
	}
	
	fakeKeydown ( char )
	{
		let key  = char;
		let code = '';
		let keyCode = 0;

		const map = {
			Nope       : { code: '',   keyCode: 0 },
			Enter      : { code: char, keyCode: 13 },
			Backspace  : { code: char, keyCode: 8 },
			Delete     : { code: char, keyCode: 46 },
			ArrowLeft  : { code: char, keyCode: 13 },
			ArrowRight : { code: char, keyCode: 13 },
			ArrowDown  : { code: char, keyCode: 13 },
			ArrowUp    : { code: char, keyCode: 13 },
			Escape     : { code: char, keyCode: 27 },
			Tab        : { code: char, keyCode: 9 },
			End        : { code: char, keyCode: 35 },
			Home       : { code: char, keyCode: 36 },
			PageUp     : { code: char, keyCode: 33 },
			PageDown   : { code: char, keyCode: 34 },
			' '        : { code: 'Space', keyCode: 32 },
		};
		
		if ( !! map[char] )
		{
			keyCode = map[char].keyCode;
			code    = map[char].code;
		}
		else
		{
			keyCode = char.toUpperCase().charCodeAt(0);
			code = /^[a-zA-Z]$/.test(char) ? `Key${char.toUpperCase()}` : '';
		}
		
		const fakeEvent = new KeyboardEvent (
			'keydown',
			{
				key        : key,
				code       : code,
				keyCode    : keyCode,
				which      : keyCode,
				shiftKey   : false,
				ctrlKey    : false,
				metaKey    : false,
				bubbles    : true,
				cancelable :true
			}
		);
		fakeEvent.isSimulated = true;
		
		this.elms.stdin.dispatchEvent ( fakeEvent );
	}
	
	_realKeydown = null;
	keydown ( e )
	{
		const ekey = e.key.toLowerCase();

		if (
			! ( (e.isTrusted || e.isSimulated) && ekey !== 'unidentified' )
			||
			this._ac.signal.aborted
		) {
			return;
		}
		
		if ( e.isTrusted )
		{
			if ( this._realKeydown )
			{
				clearTimeout ( this._realKeydown );
			}
			this._realKeydown = setTimeout ( () => { this._realKeydown = null; }, 10 );
		}

		if ( this.Shell.busy() )
		{
			this.elms.root.dispatchEvent (
				new CustomEvent (
					'terminal-keydown',
					{
					detail:
						{
							key      : e.key,
							code     : e.code,
							which    : e.which,
							keyCode  : e.keyCode,
							shiftKey : e.shiftKey,
							ctrlKey  : e.ctrlKey,
							metaKey  : e.metaKey
						}
					}
				)
			);
	
			e.preventDefault ();
			
			! this._ac.signal.aborted && this.Shell.kill ( e );

			return false;
		}
		
		if (
			this.clickclack
			&&
			! [ 'control', 'shift', 'alt', 'meta' ].includes ( ekey )
		) {
			this.Shell.clack ();
		}

		switch ( ekey )
		{
		case 'и': case 'ш': case 'г':
		case 'b': case 'i': case 'u':
				if ( ( e.ctrlKey || e.metaKey ) )
				{
					e.preventDefault ();
				}
			break;
		case 'arrowup':
		case 'arrowdown':

				const { first, last } = this.cursorPos ();

				if (
					( ekey === 'arrowup'   && first )
					||
					( ekey === 'arrowdown' && last  )
				) {
					e.preventDefault();

					const { command, err } = this.Shell.commands (
							( ekey === 'arrowup' ) ? 'prev' : 'next',
							this.elms.stdin.textContent
						);

					if ( err )
					{
						this.blink();
					}

					if ( command !== null )
					{
						this.elms.stdin.textContent = command;
					}

					this.cursorEnd ();
				}
			break;
		case 'enter':
			if ( ! e.shiftKey )
			{
				e.preventDefault ();

				const command = this.elms.stdin.textContent.trim();

				if ( ! command )
				{
					this.elms.stdin.textContent = '';
					return;
				}

				this.Shell.exec ( command );
			}
			break;
		case 'tab':
				e.preventDefault ();
				
				const { command, err } = this.Shell.commands (
						'find',
						this.elms.stdin.textContent
					);

				if ( err )
				{
					this.blink();
				}

				if ( command )
				{
					this.elms.stdin.textContent = command;
					this.cursorEnd ();
				}

				this.cursorEnd ();

			break;
		case 'end':
		case 'home':
//					e.preventDefault ();
//					
//					const sel = window.getSelection();
//					const range = document.createRange();
//					
//					if ( this.elms.input.firstChild )
//					{
//						const textNode = this.elms.input.firstChild;
//							// for End:
//							// before: input.normalize() // after: input.lastChild
//						const offset = ( ekey === 'home' ) ? 0 :textNode.textContent.length;
//						
//						range.setStart ( this.elms.input, offset );
//					}
//					else
//					{
//						range.setStart ( this.elms.input, 0 );
//					}
//					//this.elms.input.focus();
			break;
		default:
		}
			
		this.elms.terminal.classList.add ( 'blur' );
	}
	
	cursor ()
	{
		const sel = window.getSelection ();
		
		if (
			! sel.rangeCount
			||
			! this.elms.stdin
			||
			! this.elms.stdin.contains ( sel.anchorNode )
		) {
			return;
		}
		
		const range = sel.getRangeAt(0).cloneRange();
		range.setStart ( sel.focusNode, sel.focusOffset )
		range.collapse ( true );
		
		const wrap = this.elms.command.getBoundingClientRect();
		let rect = range.getBoundingClientRect();
		
		if ( ! rect.left && ! rect.top )
		{
			const span = document.createElement('span');
			span.textContent = '\u200b';
			range.insertNode ( span );
			rect = span.getBoundingClientRect();
			span.remove();
			
			sel.removeAllRanges();
			sel.addRange(range);
			this.elms.stdin.normalize();
		}
		
		this.elms.terminal.classList.remove ( 'blur' );
		
		this.elms.cursor.style.left = `${rect.left - wrap.left}px`;
		this.elms.cursor.style.top  = `${rect.top - wrap.top}px`;
	}
	
	cursorPos ()
	{
		const irect = this.elms.stdin.getBoundingClientRect();
		const crect = this.elms.cursor.getBoundingClientRect();
		
		const lh = parseFloat ( getComputedStyle ( this.elms.stdin ).lineHeight ) || crect.height || 16;
		
		if ( ! this.elms.stdin.textContent.length )
		{
			return { first: true, last: true };
		}
		
		const first = ( crect.top - irect.top ) < ( lh * .8 );
		const last  = ( irect.bottom - crect.bottom ) < ( lh * .8 );
		
		return { first, last };
	}
	
	cursorHome ()
	{
		this.cursorEnd ( true );
	}
	
	cursorEnd ( invert )
	{
		this.elms.stdin.focus ();
		
		const sel = window.getSelection ();
		const range = document.createRange ();
		
		range.selectNodeContents ( this.elms.stdin );
		range.collapse ( !! invert );
		
		sel.removeAllRanges ();
		sel.addRange ( range );
		
		this.elms.terminal.parentNode.scrollTop = this.elms.terminal.offsetHeight + 10;
		this.frame ();
	}
	
	_blink = null;
	blink ()
	{
		if ( this._blink ) return;
		
		const ps = this.elms.ps.innerHTML;
		
		this.elms.ps.innerHTML = Terminal.ERRO_PS;

		this._blink = setTimeout( () =>
		{
			this.elms.ps.innerHTML = ps;
			this._blink = null;
		}, 100 );
	}
	
	gridSize ()
	{
		const canvas = document.createElement ( 'canvas' );
		const ctx = canvas.getContext ( '2d' );
		const e = this.elms.root;
		
		const style = getComputedStyle ( e );

		const w = e.clientWidth - parseFloat ( style.paddingLeft ) - parseFloat ( style.paddingRight );
		const h = e.clientHeight - parseFloat ( style.paddingTop ) - parseFloat ( style.paddingBottom );
		
		ctx.font = style.font || `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

		const cw = ctx.measureText('0').width;
		const lh = parseFloat ( style.lineHeight ) || parseFloat ( style.fontSize ) * 1.2;

		const st = getComputedStyle ( this.elms.terminal );

		return {
			cols : Math.floor ( w / cw ),
			rows : Math.floor ( h / lh ),
			tabSize : st.tabSize
		};
	}
};
Registry.put ( Terminal );