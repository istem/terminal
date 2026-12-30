
/**
 * Std_File for StdIO Terminal Shell
 * 
 * @author me 2026
 */

Registry.put ( class Std_Data
{
	static id = 'Std_Data';

	UPLOAD_MAX_FILE_SIZE = 50 * 1024 * 1024;
	UPLOAD_MIN_FILE_SIZE_TO_CHUNKS = 15 * 1024 * 1024;
	UPLOAD_CHUNK_SIZE    = 512 * 1024;
	
	static DIRECTION_MAP =
	{
		//"2>>&1" : 'export2',
		"2>&1"  : 'export',
		//">>"    : 'export2',
		">"     : 'export',
		"<"     : 'import',
		//"<<"    : 'import2'
	};
	
	static SHORTCUT_SOURCE =
	{
		"default" : 'clipboard',
		clipboard : 'clipboard',  // in/out text / image   (default: if empty)
		//camera    : 'camera',     // in     data-arraybuffer
		//mic       : 'microphone', // in
		//audioin   : 'microphone', // in     raw= as arraybuffer; text/plain-from speech
		//audioout  : 'speaker',    // out    if data: text->synthezer; buffer->play.file
		//audio     : 'audio<dir>', // in/out
		//speakers  : 'speaker',    // out
		//speach    : '',           // speech synthezis
		//output    : 'preview',    // out    text / image
		//out       : 'preview',    // out
		blank     : 'preview',    // out
		//_blank    : 'preview',    // out
		'*'       : 'file',       // in/out any mime-type
		'*.*'     : 'file',       // in/out
		//'http://' : 'url',
		'https://': 'url'
		//'<url>'   : 'url'         // in/out
	};
	
	static SHORTCUT_MIME =
	{
		"default": 'text/plain; charset=utf-8',
		raw      : 'application/octet-stream',
		//stream   : 'application/octet-stream',
		//buffer   : 'application/octet-stream',
		text     : 'text/plain; charset=utf-8',
		json     : 'application/json',
		utf      : 'text/plain; charset=utf-8',
		html     : 'text/html; charset=utf-8',
		cp1251   : 'text/plain; charset=windows-1251',
		koi8r    : 'text/plain; charset=koi8-r',
		//"koi8-r" : 'text/plain; charset=koi8-r',
		ibm866   : 'text/plain; charset=ibm866',
		dos      : 'text/plain; charset=ibm866',
		"utf-16" : 'text/plain; charset=utf-16be',
		//"utf-16l"  : 'text/plain; charset=utf-16le',
		//"utf-16le" : 'text/plain; charset=utf-16le',
		//"utf-16b"  : 'text/plain; charset=utf-16be',
		//"utf-16be" : 'text/plain; charset=utf-16be',
		image    : 'image/jpeg',
		//jpeg     : 'image/jpeg',
		jpg      : 'image/jpeg',
		png      : 'image/png',
		csv      : 'application/csv',
		xml      : 'application/xml',
		enc      : 'application/x-www-form-urlencoded',
		//url      : 'application/x-www-form-urlencoded'
	};
	
	signal;
	
	constructor ( tname, signal )
	{
		this.signal = signal;
	}
	
	process ( redirect, content, onevent, opts )
	{
		const options = opts || this.define ( redirect );
		
		if ( ! options ) return;

		return this [ options.func ] ( options, content, onevent );
	}
	
	define ( origRedirect )
	{
		if ( ! origRedirect.length )
		{
			return;
		}
		
		const redirect  = origRedirect.slice();

		const direction = redirect.shift();
		const firstPart = Std_Data.DIRECTION_MAP [ direction ];
		
		if ( ! firstPart )
		{
			throw new Stderr ( `Unknown '${direction}' direction`, 1 );
		}
		
		const options =
		{
			message   : '',
			direction : firstPart,
			func      : '',
			source    : '',
			mime      : '', // response type | sending type
			charset   : '',
			url       : '',
			filename  : '',
			varname   : '',
			method    : '',
			headers   : {},
			vars      : {}
			// body, data ...
		};
		
		if ( ! redirect.length )
		{
			options.source = 'clipboard';
		}
		else
		{
			const part = redirect.shift();

			if ( Std_Data.SHORTCUT_SOURCE [ part ] )
			{
				options.source = Std_Data.SHORTCUT_SOURCE [ part ];

				if ( options.source === 'file' )
				{
					options.filename = part;
				}
				else if ( options.source === 'url' && ! this._isURL ( part ) )
				{
					throw new Stderr ( `Corrupt URL '${part}'`, 1 );
				}
			}
			else if ( Std_Data.SHORTCUT_MIME [ part ] )
			{
				options.source = 'clipboard';
				options.mime = Std_Data.SHORTCUT_MIME [ part ];

			}
			else if ( this._isURL ( part ) )
			{
				options.source = 'url';
				options.url    = part;
			}
			else if ( this._isFILENAME ( part ) )
			{
				options.source   = 'file';
				options.filename = part;
			}
			else if ( this._isMIME ( part ) )
			{
				options.source = 'clipboard';
				options.mime   = part;
			}
			else
			{
				throw new Stderr ( `Unknown source '${part}' for '${options.direction}'`, 1 );
			}
		}
		
		const func    = '_' + options.direction + '_' + options.source;
		const collect = '_data_' + options.source;
		
		if (
			( typeof this [ func ] !== 'function' )
			||
			( typeof this [ collect ] !== 'function' )
		) {
			throw new Stderr ( `Unsupported '${options.direction}' direction`, 1 );
		}
		
		options.func = func;

		this [ collect ] ( options, redirect );
		
		return options;
	}


	// fast check kind
	
	_isURL ( value )
	{
		if ( ! /^https?:\/\//.test ( value.toLowerCase() ) )
		{
			return false;
		}
		
		try
		{
			const url = new URL ( value );

			return url.hostname.includes ('.')
		}
		catch ( e )
		{
			return false;
		}
	}

	_isURLEncoded ( value )
	{
		if ( ! /%[0-9A-Fa-f]{2}/.test ( value ) )
		{
			return false;
		}

		try
		{
			return decodeURIComponent ( value ) !== value;
		}
		catch ( e )
		{
			return false;
		}
	}
	
	_isMIME ( value )
	{
		const r = /^[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+-]{0,126}\/[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+-]{0,126}(\s*;\s*[a-zA-Z0-9_-]+=(?:[a-zA-Z0-9_.-]+|"[^"]*"))*$/;

		if ( typeof value !== 'string' || ! r.test ( value ) )
		{
			return false;
		}

		try
		{
			const headers = new Headers();
			headers.set('Content-Type', value);

			return true;
		}
		catch (e)
		{
			return false;
		}
	};
	
	_isMIMEtext ( value )
	{
		const mime = value.split(';')[0].trim().toLowerCase();

		const textTypes = [
			'application/x-www-form-urlencoded',
			'application/json',
			'application/xml',
			'application/javascript',
			'application/x-javascript',
			'application/typescript',
			'application/yaml',
			'application/toml',
			'application/sql',
			'application/x-sh',
			'application/rtf',
			'application/csv'
		];

		return mime.startsWith ( 'text/' )
			|| textTypes.includes ( mime )
			|| mime.endsWith ( '+json' )
			|| mime.endsWith ( '+xml'  )
			|| mime.endsWith ( '+yaml' )
		;
	}
	
	_isCHARSET ( value )
	{
		try
		{
			new TextDecoder ( value );
			return true;
		}
		catch ( e )
		{
			return false;
		}
	}
	
	_isFILENAME ( value )
	{
		return ( /^[^\\/]+(?:\.[^\\/.]+|\*[^\\/]*)$/ ).test ( value );
	}
	
	_isHEADER ( value )
	{
		return ( /^[a-zA-Z0-9\-_]+:/ ).test ( value );
	}
	
	_isVAR ( value )
	{
		return ( /^[^:=\s]+\s*=/ ).test ( value );
	}
	

	// ...continue parse data
	
	_data_clipboard ( options, redirect )
	{
		options.message = options.direction + ' clipboard';
		
		if ( redirect.length && ! options.mime )
		{
			const part = redirect.shift();
			
			if ( Std_Data.SHORTCUT_MIME [ part ] )
			{
				options.mime = Std_Data.SHORTCUT_MIME [ part ];
			}
			else if ( this._isMIME ( part ) )
			{
				options.mime = part;
			}
			else
			{
				throw new Stderr ( `Unknown mime '${part}'`, 1 );
			}
		}
		
		if ( ! options.mime )
		{
			options.mime = Std_Data.SHORTCUT_MIME.default;
		}

		this._set_charset ( options );
	}
	
	_data_preview ( options, redirect )
	{
		options.message = options.direction + ' preview';
		
		if ( redirect.length && ! options.mime )
		{
			const part = redirect.shift();
			
			if ( Std_Data.SHORTCUT_MIME [ part ] )
			{
				options.mime = Std_Data.SHORTCUT_MIME [ part ];
			}
			else if ( this._isMIME ( part ) )
			{
				options.mime = part;
			}
			else
			{
				throw new Stderr ( `Unknown mime '${part}'`, 1 );
			}
		}
		
		if ( ! options.mime )
		{
			options.mime = Std_Data.SHORTCUT_MIME.default;
		}
	}
	
	_data_file ( options, redirect )
	{
		options.message = options.direction + ' file';
		
		if ( redirect.length && ! options.mime )
		{
			const part = redirect.shift();
			
			if ( Std_Data.SHORTCUT_MIME [ part ] )
			{
				options.mime = Std_Data.SHORTCUT_MIME [ part ];
			}
			else if ( this._isMIME ( part ) )
			{
				options.mime = part;
			}
			else
			{
				throw new Stderr ( `Unknown mime '${part}'`, 1 );
			}
		}
		
		if ( ! options.mime )
		{
			options.mime = Std_Data.SHORTCUT_MIME.default;
		}
		
		if ( options.direction === 'export' )
		{
			if ( options.filename.includes('*') )
			{
				throw new Stderr ( `Incorrect filename '${options.filename}'`, 1 );
			}
		}
		else if ( options.direction === 'import' )
		{
			this._set_charset ( options );
		}
		else
		{
			throw new Stderr ( `Unknown dir '${options.direction}'`, 1 );
		}
	}
	
	_data_url ( options, redirect )
	{
		if ( ! redirect.length )
		{
			options.method = options.direction === 'import' ? 'GET' : 'POST';
		}
		else
		{
			const hdrs = ['GET', 'POST', 'PUT', 'DELETE', 'HEAD', 'OPTIONS', 'CONNECT'];

			if ( hdrs.includes ( redirect[0].toUpperCase() ) )
			{
				options.method = redirect[0].toUpperCase();

				redirect.shift();
			}
		}
		
		options.message = options.direction + ' http ' + options.method + ' data';
		
		let ind = 0;

		redirect.forEach ( ( item ) =>
		{
			if ( typeof item !== 'string' || ! item.length ) return;
			
			if (
				! ind
				&&
				! options.mime && Std_Data.SHORTCUT_MIME [ item ]
			) {
				options.mime = Std_Data.SHORTCUT_MIME [ item ];
			}
			else if (
				! ind
				&&
				! options.mime && this._isMIME ( item )
			) {
				options.mime = item;
			}
			else if ( this._isHEADER ( item ) )
			{
				const idx = item.indexOf ( ':' );
				options.headers [
					item.slice ( 0, idx ).trim().toLowerCase()
				] = item.slice ( idx + 1 ).trim();
			}
			else if ( this._isVAR ( item ) )
			{
				const idx   = item.indexOf ( '=' );
				const name  = item.slice ( 0, idx ).trim();
				const value = item.slice ( idx + 1 );
				
				options.vars [
					this._isURLEncoded ( name )
						? decodeURIComponent ( name )
						: name
				] =
					this._isURLEncoded ( value )
						? decodeURIComponent ( value )
						: value;
			}
			else if (
				ind < 2 && options.direction === 'export'
				&&
				! options.varname
				&&
				! this._isFILENAME ( item )
			) {
				options.varname = item;
			}
			else if (
				ind < 3 && options.direction === 'export'
				&&
				! options.filename
				&&
				this._isFILENAME ( item )
			) {
				options.filename = item;
				
				if ( options.filename.includes('*') )
				{
					throw new Stderr ( `Incorrect filename '${options.filename}'`, 1 );
				}
			}
			else
			{
				throw new Stderr ( `Unknown argument '${item}'`, 2 );
			}
			
			ind++;
		});
		
		if ( ! options.mime )
		{
			options.mime = Std_Data.SHORTCUT_MIME.default;
		}
		
		this._set_charset ( options );
	}

	_set_charset ( options )
	{
		if ( options.mime.toLowerCase().includes('charset') )
		{
			const charset = options.mime.split(';')[1].trim().toLowerCase();

			if ( charset && (/^charset\s*=/).test ( charset ) )
			{
				const idx   = charset.indexOf ( '=' );
				const value = charset.slice ( idx+1 );

				if ( this._isCHARSET ( value ) )
				{
					options.charset = value;
				}
				else
				{
					throw new Stderr ( `Unsupported charset '${value}'`, 1 );
				}
			}
			else
			{
				throw new Stderr ( `Unknown charset '${charset}'`, 1 );
			}
		}
		else if ( this._isMIMEtext ( options.mime ) )
		{
			// todo: define charset
			//options.charset = 'unknown';
			options.charset = 'utf-8';
		}
	}


	// data handlers

	async _import_clipboard ( options, content, onevent )
	{
		const type = options.mime;

		if ( ! ( navigator.clipboard && navigator.clipboard.read ) )
		{
			if ( navigator.clipboard && navigator.clipboard.readText )
			{
				try 
				{
					return [ await navigator.clipboard.readText() ];
				}
				catch ( e ) { console.log(e); }
			}
			
			throw new Stderr ( 'Clipboard locked', 1 );
		}
		
		try 
		{
			const items = await navigator.clipboard.read();
			const results = [];
			
			for ( const item of items )
			{
				const types = item.types;
				
				const imageType = types.find ( t => t.startsWith('image/') );
				
				if ( type.startsWith('image/') && imageType )
				{
					const blob = await item.getType ( imageType );
					results.push ( await blob.arrayBuffer() );
					continue;
				}
				
				if ( type.startsWith('text/') && types.includes ( 'text/plain' ) )
				{
					const blob = await item.getType ( 'text/plain' );
					results.push ( await blob.text() );
					continue;
				}
				
				if ( type.startsWith('text/') && types.includes ( 'text/html' ) )
				{
					const blob = await item.getType ( 'text/html' );
					results.push ( await blob.text() );
				}
			}
			
			onevent ( 100, results.length ? null : new Stderr ( 'No match clipboard data', 3) );
			return results;
		}
		catch ( e )
		{
			throw new Stderr ( e || 'No access to clipboard', 1 );
		}
	}
	
	async _export_clipboard ( options, content, onevent )
	{
		if ( navigator.clipboard && navigator.clipboard.write && window.ClipboardItem )
		{
			try
			{
				let type = options.mime;
				let blob;

				if ( this._isMIMEtext ( type ) )
				{
					type = options.mime.endsWith ('/html') ? 'text/html' : 'text/plain';

					blob = this._blob ( content, type );
				}
				else if ( type.startsWith ( 'image/' ) )
				{
					type = 'image/png';

					const img = new Image ();
					const url = URL.createObjectURL ( this._blob ( content, options.mime ) );

					try
					{
						await new Promise ( (resolve, reject) =>
						{
							img.onload  = resolve;
							img.onerror = () => reject ( 'Image corrupt!' );
							img.src = url;
						});
						
						const canvas = document.createElement ( 'canvas' );
						canvas.width = img.naturalWidth;
						canvas.height = img.naturalHeight;
						canvas.getContext('2d').drawImage ( img, 0, 0 );
						
						blob = await new Promise ( (resolve) => canvas.toBlob ( resolve, type ) );
					}
					catch ( e )
					{
						throw e;
					}
					finally 
					{
						URL.revokeObjectURL ( url );
					}
				}

				await navigator.clipboard.write ([
					new ClipboardItem ({ [type] : blob })
				]);
				
				return onevent ( 100, new Stderr ('Copied!', 0) );
			}
			catch ( e )
			{
				if ( ! options.mime.startsWith('text/') ) throw new Stderr ( e, 1 );
			}
		}
		
		if ( ! options.mime.startsWith('text/') )
		{
			throw new Stderr ( 'Clibboard error', 1 );
		}

		const decoder = new TextDecoder ( options.charset );
		const text = decoder.decode (
					await this._blob (
							content,
							options.mime
						).arrayBuffer()
					)
		
		if ( navigator.clipboard && navigator.clipboard.writeText )
		{
			try
			{
				await navigator.clipboard.writeText ( content );
				return onevent ( 100, new Stderr ('Copied', 0) );
			}
			catch ( e ) { }
		}
		
		const textarea = document.createElement ( 'textarea' );

		textarea.value = content;
		textarea.style.position = 'fixed';
		textarea.style.opacity = 0;
		document.body.appendChild ( textarea );
		textarea.select ();
		
		try
		{
			document.execCommand ( 'copy' );
			return onevent ( 100, new Stderr ('Copied...', 0) );
		}
		catch ( e )
		{
			throw new Stderr ( e || 'Clibboard error', 1 );
		}
		finally
		{
			document.body.removeChild ( textarea );
		}
	}
	
	// _import_preview ( options ) { } // no support
	async _export_preview ( options, content, onevent )
	{
		const blob = this._blob ( content, options.mime );
		const url = URL.createObjectURL ( blob );

		const tab = window.open ( url, '_blank' );
		
		if ( tab )
		{
			tab.onload = () => URL.revokeObjectURL ( url );
			onevent ( 100 );
		}
		else
		{
			setTimeout ( () => URL.revokeObjectURL ( url ), 100 );
			onevent ( -1 );
		}
	}
	
	async _import_file ( options, content, onevent )
	{
		let filename = options.filename;
		
		const signal = this.signal;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const rej = ( e ) =>
			{
				onevent ( -1 );
				reject ( e );
			};
			
			if ( signal && signal.aborted )
			{
				rej ( new Stderr ( `Import already aborted`, 1 ) );
			}

			// <input type="file">
			// <progress value="0" max="100"></progress>

			const escaped = filename.replace ( /[.+?^${}()|[\]\\]/g, '\\$&' )
									.replace ( /\*/g, '.*' );

			const regex = new RegExp ( `^${escaped}$`, 'i' );
			const ext   = filename.split('.').pop();
			
			let file, reader, tmr;
			
			const ac = new AbortController();
			
			const input = document.createElement ('input');
			
			input.type = 'file';
			input.accept = '.' + ( ext === filename ? '*' : ext );
			input.style.display = 'none';
			
			const onabort = ( e ) =>
			{
				try
				{
					onevent ( -1 );
					clearTimeout ( tmr );
					input.parentNode.removeChild ( input );
					reader && reader.abort();
				}
				catch ( e ) { console.log( 'file abort', e ); }
			};
			
			const onload = ( e ) =>
			{
				onevent ( 100 );
				
				const buffer = e.target.result;
				
				resolve ([ this._decode ( options, buffer ) ]);

				ac.abort();
			};
			
			const onprogress = ( e ) =>
			{
				if ( e.lengthComputable )
				{
					onevent ( Math.round ( (e.loaded / file.size) * 100 ) );
				}
			};
			
			const onerror = ( e ) =>
			{
				const err = reader.error || {};
				rej ( new Stderr ( ( err.name || err.message || e || 'Unknown file error' ) ), 1 );
				ac.abort();
			};
			
			const load = () => 
			{
				reader = new FileReader();
				
				reader.onprogress = onprogress;
				reader.onload     = onload;
				reader.onerror    = onerror;
				
				reader.readAsArrayBuffer ( file );
			};
			
			const onchange = ( e ) =>
			{
				file = e.target.files[0];

				if ( ! file ) return ac.abort();
				
				if ( regex.test ( file.name ) )
				{
					if ( file.size > this.UPLOAD_MAX_FILE_SIZE )
					{
						//todo: read as chunks
						rej ( new Stderr ( 'File too big!', 1 ) );
						return ac.abort();
					}

					return load ();
				}

				e.target.value = '';
				
				//onevent ( 0, null, new Stderr ( `Wrong filename, expected '${filename}'`, 1 ) );
				//setTimeout ( () => input.click(), 300 );
				rej ( new Stderr ( `Wrong filename, expected '${filename}'`, 1 ) );
				return ac.abort();
			};
			
			const onclick = ( e ) =>
			{
				window.addEventListener ( 'focus', () =>
				{
					tmr = setTimeout( () => {
						if ( ! ac.signal.aborted && input.files.length === 0 )
						{
							rej ( new Stderr ('Import canceled.', 3 ) );
							ac.abort();
						}
					}, 300 );
				}, { once: true, signal : ac.signal });
			};
			
			const oncancel = ( e ) => 
			{
				rej ( new Stderr ('Import canceled', 3 ) );
				ac.abort();
			};

			document.body.appendChild ( input );
			ac.signal.addEventListener ( 'abort', onabort, { once: true } );
			
			input.addEventListener ( 'change', onchange, { signal: ac.signal } );

			if ( 'oncancel' in input )
			{
				input.addEventListener ( 'cancel', oncancel, { signal: ac.signal } );
			}
			else
			{
				input.addEventListener ( 'click',  onclick,  { signal: ac.signal } );
			}
			
			input.click();
		});	
	}
	
	async _export_file ( options, content, onevent )
	{
		const blob = this._blob ( content, options.mime );
		const url  = URL.createObjectURL ( blob );
		
		const link = document.createElement ( 'a' );

		link.href     = url;
		link.download = options.filename;

		document.body.appendChild ( link );
		link.click();

		setTimeout (
			() =>
			{
				document.body.removeChild ( link );
				URL.revokeObjectURL ( url );
			},
			100
		);
		onevent ( 100 );
	}
	
	async _import_url ( options, content, onevent )
	{
		this._body ( options, content );

		options.data = {
			method  : options.method,
			headers : options.headers,
			mode    : 'cors',
			body    : options.body,
			signal  : this.signal
		};
		
		return [ await this._fetch ( options, 'Download', onevent ) ];
		//return await this._requestXHR ( options, 'Download', onevent );
	}
	
	async _export_url ( options, content, onevent )
	{
		this._body ( options, content );
		
		options.data = {
			method  : options.method,
			headers : options.headers,
			//mode    : 'cors',
			//credentials: 'include'
			body    : options.body,
			signal  : this.signal
		};
		
		return [ await this._XHR ( options, 'Upload', onevent ) ];
	}
	
	
	// private methods
	
	_body ( options, content )
	{
		options.body = null;
		
		const hasContent = Array.isArray ( content ) ? content.length : !! content;
		
		if ( Object.keys ( options.vars ).length )
		{
			const form = new FormData();
			
			for ( let name in options.vars )
			{
				form.append ( name, options.vars[name] );
			}

			if ( hasContent )
			{
				const blob = this._blob (
						content,
						Std_Data.SHORTCUT_MIME.raw
					);
				
				form.append ( options.varname, blob, options.filename || 'data' );
				
				if (
					options.method === 'POST'
					&&
					!! options.headers['content-type']
					&&
					options.headers['content-type'].toLowerCase() === 'multipart/form-data'
				) {
					delete options.headers['content-type'];
				}
				
				options.body = form;
			}
			else //if ( options.method === 'GET' ) // проверить заголовок? хуй знает бляттттт
			{
				options.body = new URLSearchParams ( form );
			}
		}
		else if ( hasContent )
		{
			options.body = this._blob (
				content,
				Std_Data.SHORTCUT_MIME.raw
			);
		}
	}

	_blob ( content, type )
	{
		let data;

		if ( Array.isArray (content) )
		{
			data = new Array ( content.length * 2 );
			let ptr = 0, fstr = false;
			
			for ( let i = 0; i < content.length; i++ )
			{
				const item = content[i];

				data[ ptr++ ] = item;
				
				if (
					i < (content.length - 1)
					&&
					(
						typeof item === 'string'
						||
						(
							( (item instanceof ArrayBuffer) || ArrayBuffer.isView ( item ) )
							&&
							typeof content[i+1] === 'string'
						)
					)
				) {
					data[ ptr++ ] = "\r\n";
				}
			}

			data.length = ptr;
		}
		else
		{
			data = [ content ];
		}

		return new Blob ( data, { type: type } );
	}
	
	_decode ( options, buffer )
	{
		if ( ! this._isMIMEtext ( options.mime ) ) return buffer;
		
		if ( options.charset ) // if ( charset && text.includes('\uFFFD') )
		{
			try
			{
				return new TextDecoder ( options.charset, { fatal: true } ).decode ( buffer );
			}
			catch ( e ) { }
		}

		const decoded = this._attempt_decode ( buffer );
		
		return ( typeof decoded === 'string' )
			? decoded
			: new TextDecoder( 'utf-8' ).decode ( buffer )
		;
	}

	_attempt_decode ( buffer )
	{
		const isReadableText = ( str ) =>
		{
			if ( !str ) return true;

			if ( /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test ( str ) )
			{
				return false;
			}

			const cleanChars = str.match ( /[a-zA-Zа-яА-ЯёЁ0-9\s.,!?;:()\-–—"«»'\/\\@#$%^&*+=\[\]{}<>|~`№]/g );
			const ratio = ( cleanChars ? cleanChars.length : 0 ) / str.length;

			return ratio > 0.85;
		};

		const bytes = new Uint8Array ( buffer );

		const hasUtf16Bom = ( bytes[0] === 0xFF && bytes[1] === 0xFE ) || ( bytes[0] === 0xFE && bytes[1] === 0xFF );
		
		if ( ! hasUtf16Bom && bytes.subarray ( 0, 4096 ).includes ( 0 ) )
		{
			return buffer;
		}

		const encodings = [
			'utf-8', 'utf-16le', 'utf-16be', 'windows-1251', 'koi8-r', 'ibm866'
		];

		for ( const enc of encodings )
		{
			try
			{
				// Для UTF-16 проверяем только если есть BOM, иначе он прочитает любой набор байтов как иероглифы
				if ( enc.startsWith ( 'utf-16' ) && ! hasUtf16Bom )
				{
					continue;
				}
				
				const decoded = new TextDecoder ( enc, { fatal: true } ).decode ( buffer );
				
				if ( isReadableText ( decoded ) )
				{
					return decoded;
				}
			}
			catch ( e ) { }
		}

		return buffer;
	}
	
	async _fetch ( options, kind, onevent )
	{
		try
		{
			const response = await fetch ( options.url, options.data );
			
			if ( options.method === 'HEAD' )
			{
				const headers = Object.fromEntries ( response.headers.entries() );
				return JSON.stringify ( headers );
			}
			
			if ( ! response.ok )
			{
				throw new Stderr ( `${kind} error '${response.status}'`, 1 );
			}
			
			const contentLen = +response.headers.get('Content-Length');
			const reader = response.body.getReader();
			
			let received = 0;
			const chunks = [];
			
			while ( true )
			{
				const { done, value } = await reader.read();
				if ( done ) break;
				
				chunks.push ( value );
				received += value.length;
				
				if ( contentLen )
				{
					const perc = Math.round ( (received / contentLen) * 100 );
					onevent ( perc );
				}
				else
				{
					onevent ( null, null, received );
				}
			}
			
			onevent ( 100 );
			
			const blob = new Blob ( chunks );

			return this._decode ( options, await blob.arrayBuffer() );
		}
		catch ( e )
		{
			throw e;
		}
	}
		
	async _XHR ( options, kind, onevent )
	{
		const signal = options.data.signal;
		
		return new Promise ( ( resolve, reject ) =>
		{
			if ( signal && signal.aborted )
			{
				reject ( new Stderr ( `${kind} already aborted`, 1 ) );
			}
			
			const xhr = new XMLHttpRequest ();
			xhr.open ( options.data.method, options.url, true );
			
			xhr.withCredentials = false;
			xhr.responseType = 'arraybuffer';

			for ( let name in options.data.headers )
			{
				xhr.setRequestHeader ( name, options.data.headers[name] );
			}
			
			const onabort = () =>
			{
				try { xhr.abort(); } catch ( e ) {};
			};
			
			signal.addEventListener ( 'abort', onabort, { once: true } );
			
			if ( 
				options.body instanceof Blob
				&&
				options.body.type
				&&
				! options.data.headers['content-type']
			) {
				xhr.setRequestHeader ( 'Content-Type', options.body.type );
			}
			
			if ( options.body )
			{
				xhr.upload.onprogress = ( e ) =>
				{
					if ( e.lengthComputable )
					{
						const perc = Math.round ( (e.loaded / e.total) * 100 );
						onevent ( perc );
					}
				};
			}
			
			xhr.onload = ( e ) =>
			{
				signal && signal.removeEventListener ( 'abort', onabort );
				
				if ( options.method === 'HEAD' )
				{
					const rhdrs = xhr.getAllResponseHeaders().trim().split( /[\r\n]+/ );
					const hdrs  = {};

					rhdrs.forEach ( ( line ) => 
					{
						const idx = line.indexOf(':');
						if ( idx <= 0 ) return;
						
						hdrs [ line.slice ( 0, idx ).trim() ] = line.slice(idx+1).trim();
					});
					resolve ( JSON.stringify ( hdrs ) );
				}
				
				if ( xhr.status >= 200 && xhr.status < 300 )
				{
					onevent ( 100 );
					resolve ( this._decode ( options, xhr.response ) );
				}
				else
				{
					reject ( new Stderr ( `${kind} error '${xhr.status}'`, 1 ) );
				}
			};
			
			xhr.onerror = () => 
			{
				signal && signal.removeEventListener ( 'abort', onabort );
				reject ( new Stderr ( `${kind} network error`, 1 ) );
			};
			
			xhr.onabort = () => 
			{
				reject ( new Stderr ( `${kind} aborted`, 1 ) );
			};
			
			xhr.send ( options.body );
		});
	}

	//todo:
	async __chunks ( file, encoding, chunksize )
	{
		//                                              transfer
		// worker.js & postMessage({chunk:value.buffer},[value.buffer])
		// 
		// http:
		// Serv: Accept-Ranges: , 
		//		Access-Control-Allow-Origin:* 
		//		Access-Control-Allow-Headers: Range (разрешает браузреру отправлять Range)
		//		Access-Control-Expose-Headers: Content-Range, Accept-Ranges, Content-Length (разрешает JS читать заголовки ответа)
		// Clnt: Range: <bytesStart>-<bytesEnd-1> , code=206
		// Serv: Content-Range: <bytes>-<bytes>/<filesize>, ETag|Last-Modified
		// 
		//yield? ;
		
		encoding  = encoding  || this.UPLOAD_DEF_ENCODING;
		chunksize = chunksize || this.UPLOAD_CHUNK_SIZE;
		
		const decoder = new TextDecoder ( encoding );
		
		let offset = 0, leftover = '';

		while ( offset < file.size )
		{
			const slice = file.slice ( offset, offset + chunksize );
			
			const buffer = await new Promise ( (resolve, reject) =>
			{
				const reader = new FileReader ();
				reader.onload = (e) => resolve ( e.target.result );
				reader.onerror = () => reject ( reader.error );
				reader.onprogress = (e) => onprogress ( Math.round ( (e.loaded / file.size) * 100 ) );
				reader.readAsArrayBuffer ( slice );
			});
			
			const last = ( offset + chunksize ) >= file.size;
			
			const textChunk = decoder.decode ( buffer, { stream : ! last } );
			
			const lines = ( leftover + textChunk ).split ( /\r?\n/ );
			leftover = last ? '' : lines.pop();
			
			callbackProcess ( lines );
			
			offset += chunksize;
			// onprogress Math.min( 100, Math.round ( (offset / file.size) * 100 ) );
			
			// pause for browser
			await new Promise( resolve => setTimeout ( resolve, 0 ) );
		}
	}
});