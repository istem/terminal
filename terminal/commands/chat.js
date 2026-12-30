
/**
 * Chat for Terminal Commands
 * 
 * @type <Template>
 */

Registry.put ( class Command_chat extends Registry.Command
{
	static schema =
	{
		name          : 'chat',
		description   : 'Simple WebRTC chat',
		help          : 'Use internal commands (when input mode active):\n'
						+ ' :name Newname - change own name\n'
						+ ' :restart - drop and restarting all connections\n'
						+ ' :system on | :system off - switch visible system messages\n'
						+ ' :export on | :export off - save new chat messages into buffer\n'
						+ ' :mic on | :mic off - switch voice messaging\n'
						+ ' :mic 1 | :mic 0 - switch microphone mute\n'
						+ ' :help - print this help into chat (visible only you)\n'
						+ ' :clear - clear chat window\n'
						+ ' :q - quit from input mode (press Enter - for enable again)'
						,
		version       : '1.0',
		multipleFirstArg : false,
		unknownOption : 'strict',
		options:  {
			'export' : { type: "boolean", name: "", description: "Saving chat messages into output buffer" },
		},
		args:     [],
		examples: [],
		suggestions: [ ],
		tools : [ 'input', 'text', 'crypto', 'webrtc' ]
	};
	
	listener ( e )
	{
		const ekey = e.key.toLowerCase();
		switch ( ekey )
		{
			case 'home':
					this.chatCur = 0;
				break;
			case 'end':
					this.chatCur = this.chatLines.length +1;
				break;
			case 'arrowup':
					if ( this.tool.input.active && this.tool.input.rows > 1 ) 
					{
						return this.tool.input.handler ( e, ekey );
					}
					this.chatCur--;
				break;
			case 'arrowdown':
					if ( this.tool.input.active && this.tool.input.rows > 1 ) 
					{
						return this.tool.input.handler ( e, ekey );
					}
					this.chatCur++;
				break;
			case 'pageup':
					this.chatCur -= this.terminal.grid.rows - 1 - this.head - (this.tool.input.active ? this.tool.input.rows : 0);
				break;
			case 'pagedown':
					this.curr += this.terminal.grid.rows - 1 - this.head -(this.tool.input.active ? this.tool.input.rows : 0);
				break;
			default:
					if ( this.tool.input.active )
					{
						return this.tool.input.handler ( e, ekey );
					}
					switch ( e.keyCode )
					{
						case 13: // Enter
								this.activateInput ();
							break;
						default:
							return;
					}
		}

		this.terminal.clack();
		
		this.out();
	}
		
	send ( message )
	{
		if ( ! message.trim() )
		{
			return this.out();
		}
		
		const data = {
			name    : this.tool.webrtc.nname(),
			message : message
		};
		
		const idx = this._pushChat ( this.ansiI ( this._prepareMess ( data ) ) );
		this.checkCur ( idx[1] - idx[0] );

		this.tool.webrtc.send (
			data,
			( messID, error ) =>
			{
				if ( ! error )
				{
					for ( let i = idx[0]; i <= idx[1]; i++ )
					{
						if ( this.chatLines[ i ] )
						{
							this.chatLines[ i ] = this.ansi0 ( this.chatLines[ i ], 'i' );
						}
					}
				}
				else
				{
					this._sysmess ( `Sended ${error}` );
				}
				//todo: input.result(); current connections status
				this.out();
			}
		);
		
		this.out();
	}

	sysmess ( data )
	{
		if ( ! this.running ) return;
		
		const text = this.ansiI ( this.ansiD ( this.tool.text.clean ( data.message.toString() ) ) );
		
		if ( this.showSysmess )
		{
			const idx = this._pushChat ( text );
			this.out();
			//todo: service messages -> remove after ok : timeout or flag=autoremove
		}
		else if ( ! this.showSysmess && this.exportChat )
		{
			this.buffer ( text.replace ('\n', ' ') );
		}
	}

	receive ( data )
	{
		const idx = this._pushChat ( this._prepareMess ( data ) );
		
		this.checkCur ( idx[1] - idx[0] );

		this.out();
	}

	online ( ids )
	{
		this.userLines = {};
		
		if ( ! ids.length ) ids = [
			{ name: 'Nobody online yet…', uuid: '0', online: false, connected: 'no' }
		];

		const map =
		{
			no   : ' ',
			yes  : this.ansiSym('✓'),
			wait : this.ansiSym('○'),
			me   : this.ansiSym('⚑')
		};

		const push = ( user ) => 
		{			
			let name;

			if ( !! this.userVoices[ user.uuid ] )
			{
				name = this.ansiV ( ' ' + this._prepareName ( user.name, null, 3 ) + ' ' );
			}
			else
			{
				name = this._prepareName ( user.name, null, 1 );
			}

			this.userLines [ user.uuid ] = ( map [ user.connected || 'no' ] || ' ')
				+ ' '
				+ ( user.online ? name : this.ansiD ( this.ansi0 ( name, 'b' ) )  );
		};
		
		ids.forEach ( ( user ) => push (user) );

		this.out();
	}
	
	userVoices = {};
	ondata ( data )
	{
		if ( data.kind && data.kind === 'mic' )
		{//todo: broken url... 5..10 attempts
			if ( ! data.voice )
			{
				delete this.userVoices[ data.uuid ];
			}
			else
			{
				this.userVoices[ data.uuid ] = true;
			}
		}
		else if ( !! data.broken )
		{
			this._sysmess ( new Stderr ( `Signaling server not respond or broken...`, 1) );
			this._sysmess ( new Stderr ( `Type ':restart' for restarting connections...`, 3) );
		}
	}
	
	command ( input, end )
	{
		let sysmess = this.showSysmess;
		const unkn = ( v ) => this._sysmess ( v );
		
		const commands = {
			'name'    : ( v ) =>
				{
					if ( v )
					{
						this.tool.webrtc.nname ( v );
						this.tool.input.prompt ( this._prepareName(v) + '>' )
					}
					this._sysmess ( v ? `You change name to ${v}` : 'Name value required!' );
				},
			'restart' : () =>
				{
					this._sysmess ( `Try restart connections...` );
					this.tool.webrtc.retry ();
				},
			'mic'     : ( v ) => // todo: voice  :mic=on :mic=off | :mic on
				{
					if ( ! ['on','off'].includes (v) )
					{
						if ( ! ['0','1'].includes (v) )
						{
							return unkn ( `Unknown mic value '${v}'` );
						}
						
						return this.tool.webrtc.voicemute ( v === '0' );
					}
					
					const m = 'voice' + v;

					this.tool.webrtc[ m ]();
				},
			'system'  : ( v ) =>
				{
					if ( ! ['on','off'].includes (v) )
					{
						return unkn ( `Unknown value '${v}'` );
					}

					sysmess = ( v === 'on' );
					this._sysmess ( `System messages switches to '${v}'` );
				},
			'export'  : ( v ) =>
				{
					if ( ! ['on','off'].includes (v) )
					{
						return unkn ( `Unknown export value '${v}'` );
					}
					
					this.exportChat = ( v === 'on' );
					this._sysmess ( `Chat messages export switches to '${v}'` );
				},
			'help'    : () =>
				{
					Command_chat.schema.help.split('\n').forEach ( ( h ) =>
					{
						this._sysmess ( h );
					});
				},
			'clear'   : () =>
				{
					this.chatLines = [];
				}
			//'file'    : '',                                                   // send file to ...
		};
		
		this.tool.input.clear();
		const m = input.match ( /^:([^=\s]+)([=\s]+)?(.*)/ );
		
		if ( ! m || ! commands [ m[1] ] )
		{
			return this.send ( input );
		}

		this.showSysmess = true;

		commands [ m[1] ] ( ( m[3] || '' ).trim() );
		
		this.showSysmess = sysmess;
		
		this.out ();
	}
	
	checkCur ( limit )
	{
		const rows = this.terminal.grid.rows - 1 - this.head - (this.tool.input.active ? this.tool.input.rows : 0);
		
		if ( this.chatCur < 0 )
		{
			this.chatCur = 0;
		}
		
		if ( this.chatCur > ( this.chatLines.length - rows ) )
		{
			this.chatCur = ( this.chatLines.length - rows );
		}
		
		if ( this.chatLines.length < rows )
		{
			this.chatCur = 0;
		}
		else if (
			this.chatLines.length - (this.chatCur + rows) >= 0
			&&
			this.chatLines.length - (this.chatCur + rows) < ( (limit||0) + this.scrRows )
		) {
			this.chatCur = this.chatLines.length - rows;
		}
	}
	
	out ()
	{
		this.checkCur ();
		
		const scrollbar = this.tool.text.scrollbar (
				this.chatLines.length,
				this.chatCur,
				this.head + ( this.tool.input.active ? this.tool.input.rows : 0 )
			);
	
		scrollbar.shift = this.chatCur;
		scrollbar.pos   = 'left';
		
		this.noScrollbar = this.chatLines.length < ( this.terminal.grid.rows - this.head - 1 - ( this.tool.input.active ? this.tool.input.rows : 0 ) );

		const userIdx = Object.keys ( this.userLines );
		const len = this.terminal.grid.cols - ( this.userWidth + this.gap-1 );

		this.tool.text.fprint (
			( i ) => (
				( this.noScrollbar ? '  ':'' )
				+ (
					this.chatLines [ this.chatCur + i ] || ''
				) + this.indent ( len - this.tool.text.strlen ( this.chatLines [ this.chatCur + i ] || '' ) )
				//+ this.indent ( this.gap+1 )
				+ ( this.userLines[ userIdx[i] || '' ] || '' )
			),
			0,
			this.head,
			this.tool.input.active ? this.tool.input.rows : 0,
			this.noScrollbar ? null : scrollbar
		);
	}

	header ()
	{
		let rows = this.terminal.grid.rows - 1;
		
		const len = this.terminal.grid.cols - ( this.userWidth + this.gap + 1 );
		
		let h1 = '[ ' + this.tool.text.center ( ' Chat ',  len-4, '·', true )[0] + ' ]';
		let h2 = '[ ' + this.tool.text.center ( ' Users ', this.userWidth-4, '·', true )[0] + ' ]';
		
		super.print( h1 + this.indent( this.gap+1 ) + h2, rows );
		super.print( ' ', rows - 1 );
	}
	
	activateInput ()
	{
		this.tool.input.start (
			(v, e) => this.command (v, e),
			this.tool.input.prompt (
				this._prepareName (
					this.tool.webrtc.nname (),
					'--'
				) + '>'
			)
		);
	}
	
	_prepareName ( name, defaultName, shift )
	{
		let nname = this.tool.text.clean ( this.ansi0 ( name || '' ) ).trim();
			
		if ( this.tool.text.strlen ( nname ) >= (this.userWidth - 4 - (shift||0) ) )
		{
			nname = this.tool.text.crop ( nname, (this.userWidth - 4 - (shift||0) ) - 1 ) + '…';
		}

		return nname ? this.ansiB ( nname ) : this.ansiD ( defaultName || 'void' );
	}
	
	_prepareMess ( data )
	{
		return this._prepareName ( data.name )
				+ '> '
				+ this.tool.text.clean ( data.message );
	}
	
	_pushChat ( text )
	{
		const len = this.terminal.grid.cols - ( this.userWidth + this.gap + 3 );

		if ( this.exportChat )
		{
			this.buffer ( text.replace ('\n', ' ') );
		}

		const start = this.chatLines.length;

		this.tool.text.split ( text.replace ('\n', ' '), len )
			.forEach ( ( v ) => this.chatLines.push ( v ) );
	
		return [ start, this.chatLines.length - 1 ];
	}
		
	_sysmess ( text )
	{
		this.sysmess ({ message: text });
	}
	
	head      = 2;
	gap       = 2;
	scrRows   = 2;
	chatLines = [];
	chatCur   = 0;
	userLines = {};
	userWidth = 24;
	
	noScrollbar = false;
	exportChat  = false;
	showSysmess = true;

	main ()
	{
		this.bindKeys();
		
		this.terminal.screen ( 'shadow', 'Terminal Messenger' );
		this.terminal.clear ();
		this.tool.text.cls ();

		this.tool.input.maxLen = 512;
		this.userWidth = Math.max ( (this.terminal.grid.cols / 4)|0, this.userWidth );

		this.exportChat = !! this.cmd.options.export;
		
		this.header ();
		this.activateInput ();
		this._sysmess( "OK Started. Type ':help' for more info..." );
		this.online ([]);
		
		this.tool.webrtc.init (
			( m ) => this.receive ( m ),
			( v ) => this.online ( v ),
			( s ) => this.sysmess ( s ),
			( c ) => this.ondata ( c )
		);

		this.out ();
	}
});