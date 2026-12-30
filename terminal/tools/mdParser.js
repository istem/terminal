
/* 
 * Tool 'MARKDOWN.MD' Parser for Terminal Command
 * 
 * @author me 2026
 */

Registry.put ( class Tool_mdParser
{	
	static tool = 'mdParser';
	
	/**
	 * @var Command
	 */
	parent; 
	
	constructor ( parent )
	{
		this.parent = parent;
	}
	
	destructor ()
	{
		this.parent   = null;
	}

	
	WRAP_ANSI = true;
	
	DEFAULT_TITLE = 'Home';

	static ANSI = {
		boldOn: '\x1b[1m',
		boldOff: '\x1b[22m',
		strikeOn: '\x1b[9m',
		strikeOff: '\x1b[29m',
		italicOn: '\x1b[3m',
		italicOff: '\x1b[23m',
		underlineOn: '\x1b[4m',
		underlineOff: '\x1b[24m',
		dimOn: '\x1b[2m',
		dimOff: '\x1b[22m',
		emjOn: '\x1B[11m',
		emjOff: '\x1B[10m',
		symOn: '\x1B[12m',
		symOff: '\x1B[10m',
		frmOn: '\x1B[51m',
		frmOff: '\x1B[54m',
		supOn: '\x1B[73m',
		supOff: '\x1B[75m',
		subOn: '\x1B[74m',
		subOff: '\x1B[75m'
	};

	static RU_MAP = {
		а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
		з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
		п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
		ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
	};

	static ESCPBL_REGEXP = /\\([\\`*_{}\[\]()#+\-.!~>|])/g;
	
	static EMJSYM_REGEXP;
	
	static BIDIEX_REGEXP = /[\u00AD\u202A-\u202E\u2066-\u2069]/g;
	
	static SPACES_REGEXP = /[\u00A0\u2000-\u200A\u202F\u205F]/g;
	
	_createESRegexp ()
	{
		if ( Tool_mdParser.EMJSYM_REGEXP ) return;

		let r;
		try
		{
			r = new RegExp ( "\\p{RGI_Emoji}", "gv" );
		}
		catch (e)
		{
			r = new RegExp ( "(?:\\p{Regional_Indicator}{2}|\\u{1F3F4}[\\u{E0061}-\\u{E007A}]+\\u{E007F}|(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)(?:\\uFE0F|\\p{Emoji_Modifier})?(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?)*)", "gu" );
		}
		
		const re2 = `${r.source}|[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\u3000-\\u303E\\uFF01-\\uFF60\\uFFE0-\\uFFE6\\uFFFD]`;
		const re1 = "(?:[0-9#*]\\uFE0F?\\u20E3|[\\p{Extended_Pictographic}\\u2190-\\u21FF\\u2500-\\u257F\\u2600-\\u27BF\\u00A9\\u00AE\\u2122\\u0900-\\u097F\\u0F00-\\u0FFF\\uFB50-\\uFDFF\\uFE70-\\uFEFF]\\p{M}*)";
		
		Tool_mdParser.EMJSYM_REGEXP = new RegExp ( `(?<emj>${re2})|(?<sym>${re1})`, r.flags );
	}
	
	parse ( mdTextLines )
	{
		const usedSlugs = new Map ();
		const items = [];
		const parentStack = [ { key: null, rawLevel: 0, level: 0 } ];

		let currentItem = null;

		// code blocks state
		let fenceChar = null; // '`' or '~'
		let inIndentedCode = false;

		// tables and setext-headers state
		let tableBuffer = [];

		let lastLineKind = 'empty'; // 'empty', 'text', 'list', 'other', 'yaml'
		let lastRawLine = '';

		const ensureCurrentItem = () =>
		{
			if ( currentItem ) return;

			const key = this._createSlug ( this.DEFAULT_TITLE, usedSlugs );

			currentItem = {
				key      : key,
				parent   : null,
				level    : 1,
				rawLevel : 1,
				title    : this.DEFAULT_TITLE,
				meta     : null,
				hasChildren: false,
				_lines   : []
			};

			items.push ( currentItem );
			parentStack.push ( { key, rawLevel: 1, level: 1 } );
		};

		const addHeading = ( rawLevel, rawHeadingText ) =>
		{
			const { cleanTitle, metaHeaders } = this._parseHeadingText ( rawHeadingText );
			const key = this._createSlug ( cleanTitle, usedSlugs );

			while ( parentStack[parentStack.length - 1].rawLevel >= rawLevel )
			{
				parentStack.pop ();
			}

			const parent = parentStack[ parentStack.length - 1 ];
			const level = parent.level + 1;

			currentItem = {
				key      : key,
				parent   : parent.key,
				level,
				rawLevel,
				title    : cleanTitle,
				meta     : metaHeaders,
				hasChildren: false,
				_lines   : []
			};

			if ( parent.key )
			{
				const parentObj = items.find ( ( item ) => item.key === parent.key );
				if ( parentObj ) parentObj.hasChildren = true;
			}

			items.push ( currentItem );
			parentStack.push ( { key, rawLevel, level } );
		};

		const flushTable = () =>
		{
			if ( ! tableBuffer.length ) return;
			ensureCurrentItem ();
			const rendered = this._processTable ( tableBuffer );

			if ( rendered )
			{
				// mark it for latest parsed
				currentItem._lines.push ( '\n--table--\n' );
				currentItem._lines.push ( rendered );
				currentItem._lines.push ( '\n--table--\n' );
			}
			tableBuffer = [];
		};

		const closeIndentedCode = () =>
		{
			if ( ! inIndentedCode ) return;

			inIndentedCode = false;
			if ( currentItem )
			{
				currentItem._lines.push ( Tool_mdParser.ANSI.dimOff + '\n' );
			}
		};

		for ( const sourceLine of mdTextLines )
		{
			const rawLine = sourceLine
				.replace ( Tool_mdParser.BIDIEX_REGEXP, '' )
				.replace ( Tool_mdParser.SPACES_REGEXP, ' ' )
			;
			
			const trimmed = rawLine.trim ();
			
			if ( ! currentItem && trimmed === '---' )
			{
				lastLineKind = 'yaml';
				addHeading ( 1, '---' );
				continue;
			}
			if ( lastLineKind === 'yaml' && trimmed === '---' )
			{
				lastLineKind = '';
				continue;
			}
			if ( lastLineKind === 'yaml' )
			{
				ensureCurrentItem ();
				currentItem._lines.push ( '' + this._wrapEmj ( rawLine ) + '\n' );
				continue;
			}
			
			// code blocks ( ``` or ~~~ ) or LaTeX ( $$ )
			const fenceMatch = trimmed.match ( /^(`{3,}|~{3,}|\${2,})/ );
			if ( fenceMatch )
			{
				const char = fenceMatch[1][0];
				if ( !fenceChar )
				{
					flushTable ();
					closeIndentedCode ();
					fenceChar = char;
					
					if ( currentItem )
					{
						currentItem._lines.push ( '\n' );
					}

					lastLineKind = 'other';
					continue;
				}
				else if ( fenceChar === char )
				{
					fenceChar = null;

					if ( currentItem )
					{
//						currentItem._lines.push ( '\n' );
						//currentItem._lines.push ( ' \n' );
					}

					lastLineKind = 'other';
					continue;
				}
			}

			if ( fenceChar )
			{
				ensureCurrentItem ();
				currentItem._lines.push (
					'  '
					+ Tool_mdParser.ANSI.dimOn
					+ this._wrapEmj ( rawLine )
					+ Tool_mdParser.ANSI.dimOff
					+ '\n'
				);
				continue;
			}

			// code blocks with leading tab or 4-spaces
			const isIndented = /^(?: {4}|\t)/.test ( rawLine ) && trimmed.length > 0;
			const isListItem = /^\s*(?:[-*+]|\d+\.)\s+/.test ( rawLine );

			if (
				isIndented
				&&
				(
					inIndentedCode
					||
					( lastLineKind !== 'list' && ! isListItem )
				)
			) {
				flushTable ();
				ensureCurrentItem ();

				if ( ! inIndentedCode )
				{
					inIndentedCode = true;
					currentItem._lines.push ( '\n' );
				}

				const codeLine = rawLine.replace ( /^(?: {4}|\t)/, '' );
				currentItem._lines.push (
					'  '
					+ Tool_mdParser.ANSI.dimOn
					+ this._wrapEmj ( codeLine )
					+ Tool_mdParser.ANSI.dimOff
					+ '\n'
				);

				lastLineKind = 'code';
				continue;
			}
			else if ( inIndentedCode && trimmed.length > 0 )
			{
				closeIndentedCode ();
			}
			else if ( inIndentedCode && trimmed.length === 0 )
			{
				currentItem._lines.push ( ' ' + '\n' );
				continue;
			}

			// tables
			if ( this._isTableLine ( rawLine ) )
			{
				tableBuffer.push ( rawLine );

				lastLineKind = 'other';
				continue;
			}
			else if ( tableBuffer.length )
			{
				flushTable ();
			}

			// setext-headers ( === or --- ... )
			const setextMatch = trimmed.match ( /^(=+|-+)$/ );
			if (
				setextMatch
				&&
				lastLineKind === 'text'
				&&
				currentItem
				&&
				currentItem._lines.length > 0
			) {
				// drop prev item
				if ( ! currentItem._lines.pop ().trim() )
				{
					currentItem._lines.pop ();
				}
				
				const rawLevel = setextMatch[1][0] === '=' ? 1 : 2;
				addHeading ( rawLevel, lastRawLine.trim () );
				
				lastLineKind = 'other';
				lastRawLine = '';
				continue;
			}

			// atx-header ( #.. )
			const headingMatch = rawLine.match ( /^(#{1,6})\s+(.*)/ );
			if ( headingMatch )
			{
				const rawLevel = headingMatch[1].length;
				addHeading ( rawLevel, headingMatch[2].trim () );
				
				lastLineKind = 'other';
				lastRawLine = '';
				continue;
			}

			// text contents
			ensureCurrentItem ();
			if ( trimmed.length )
			{
				currentItem._lines.push ( this._formatLine ( rawLine ) );
			}

			if ( trimmed.length === 0 )
			{
				if (
					currentItem._lines.length
					&&
					! /^>\s?(.*)/.test ( lastRawLine )
				)
				{
					currentItem._lines.push ( ' \n' );
				}

				if (
					lastRawLine.length
					&&
					lastLineKind !== 'list'
				) {
					currentItem._lines.push ( ' \n' );
				}

				lastLineKind = 'empty';
			}
			else if ( isListItem )
			{
				let _ci = currentItem._lines.pop();

				if ( lastLineKind !== 'list' )
				{
					currentItem._lines.push ( '\n' );
				}

				currentItem._lines.push ( ' ' + _ci + '\n' );

				lastLineKind = 'list';

			}
			else if ( /^>\s?/.test ( rawLine ) || /^-{3,}$/.test ( trimmed ) )
			{
				lastLineKind = 'other';
			}
			else
			{
				if ( lastLineKind === 'list' )
				{
					currentItem._lines.push ( '\n' );
				}
				else
				{
					if ( /(\s\s|<br>|<br\/>)$/.test ( rawLine ) )
					{
						let _cj = currentItem._lines.pop();
						
						currentItem._lines.push (
							_cj.replace ( /(\s\s|<br>|<br\/>)$/, '' )
						);
						currentItem._lines.push ( '\n' );
					}
					else
					{
						currentItem._lines.push ( ' ' );
					}
					
					lastLineKind = 'text';
				}
			}
			
			lastRawLine = rawLine;
		}

		flushTable ();
		closeIndentedCode ();

		return items.map ( ( { _lines, ...rest } ) =>
			({
				...rest,
				content: _lines.join ( '' ).replace ( this.WRAP_ANSI ? '' : /\x1b\[[0-9;]*m/g, '' )
			})
		);
	}

	_parseHeadingText ( rawHeading )
	{
		const links = [];
		const images = [];
		
		let clean = rawHeading;

		// ![alt](src "title")
		clean = clean.replace (
			/!\[((?:\\.|[^\[\]])*)\]\(((?:[^()\s]+|\([^()\s]*\))+)(?:\s+"([^"]*)")?\)/g ,
			( _, alt, src, title ) =>
				{
					images.push ( {
						alt: alt.trim (),
						src: src.trim (),
						...( title ? { title: title.trim () } : { } )
						} );
					return alt;
				}
		);

		// [text](url "title")
		clean = clean.replace (
			/\[((?:\\.|[^\[\]])+)\]\(((?:[^()\s]+|\([^()\s]*\))+)(?:\s+"([^"]*)")?\)/g ,
			( _, text, url, title ) =>
				{
					links.push ( {
						text: text.replace ( Tool_mdParser.ESCPBL_REGEXP, '$1' ).trim (),
						url: url.trim (),
						...( title ? { title: title.trim () } : {} )
					});
					return text;
				}
		);

		// drop inline-markdown
		clean = clean
			.replace ( /`([^`]+)`/g, '$1' )
			.replace ( /\*\*(.+?)\*\*/g, '$1' )
			.replace ( /__(.+?)__/g, '$1' )
			.replace ( /<u>(.+?)<\/u>/gi, '$1' )
			.replace ( /(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '$1' )
			.replace ( /(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '$1' )
			.replace ( Tool_mdParser.ESCPBL_REGEXP, '$1' )
			//.replace ( /<[^>]+>/g, '' ) // drop any <a name="...">, <img ...>
			.replace ( /\s+#+\s*$/, '' )  // drop closed tailing ###
			.trim ();

		// fallback if lost alt
		if ( ! clean && images.length > 0 )
		{
			clean = images[0].title || images[0].src.split ( '/' ).pop ();
		}

		const hasMeta = (
			links.length > 0
			||
			images.length > 0
			||
			clean !== rawHeading.replace ( Tool_mdParser.ESCPBL_REGEXP, '$1' ).trim ()
		);

		return {
			cleanTitle: this._wrapEmj ( clean ),
			metaHeaders: hasMeta
				? {
					raw: rawHeading,
					...( links.length > 0 ? { links } : { } ),
					...( images.length > 0 ? { images } : { } )
				}
				: null
		};
	}
	
	_formatLine ( line )
	{
		const ANSI = Tool_mdParser.ANSI;

		line = line.replace (
			/^(\s*)[\-*+]\s+\[([ xX])\]\s+(.*)/,
			( _, indent, state, item ) =>
				{
					const box = state.toLowerCase () === 'x' ? '[x]' : '[ ]';
					return `${indent}${box} ${item}`;
				});

		// list item
		line = line.replace (
			/^(\s*)[-*+]\s+(.*)/,
			( _, indent, item ) => `${indent}• ${item}`
		);

		// numeric list item
		line = line.replace (
			/^(\s*)(\d+\.)\s+(.*)/,
			( _, indent, num, item ) => `${indent}${num} ${item}`
		);

		// warnings
		line = line.replace (
			/^>\s?\[!(.*)\]\s*$/,
			`${ANSI.frmOn} $1 ${ANSI.frmOff}\n`
		);

		// citates
		line = line.replace (
			/^>\s?(.*)/,
			`${ANSI.dimOn}│${ANSI.dimOff} $1\n`
		);

		if ( /^-{3,}$/.test ( line.trim () ) )
		{
			return `${ANSI.dimOn}--${ANSI.dimOff}`;
		}

		return this._formatInline ( line );
	}

	_formatInline ( text )
	{
		const ANSI = Tool_mdParser.ANSI;

		const codeSnippets = [];
		text = text.replace ( /`([^`]+)`/g, ( _, code ) =>
		{
			codeSnippets.push (
				`${ANSI.dimOn}${code}${ANSI.dimOff}`
			);
			return `\u0000CODE${codeSnippets.length - 1}\u0000`;
		});
		text = text.replace ( /\$([^$]+)\$/g, ( _, latex ) =>
		{
			codeSnippets.push (
				`${ANSI.dimOn}${latex}${ANSI.dimOff}`
			);
			return `\u0000CODE${codeSnippets.length - 1}\u0000`;
		});
		
		const escapedChars = [];
		text = text.replace ( Tool_mdParser.ESCPBL_REGEXP, ( _, ch ) =>
		{
			escapedChars.push ( ch );
			return `\u0000ESC${escapedChars.length - 1}\u0000`;
		});
		
		const rep = [
			[	// '[' and ']' - first
				/\[([^\]]+)\]\(([^)]+)\)/g ,
				`$1 (${ANSI.underlineOn}$2${ANSI.underlineOff})`
			],
			
			// 
			[
				/(?<!\*)\*\*\*(?!\*|\s)(.+?)(?<!\*|\s)\*\*\*(?!\*)/g,
				`${ANSI.boldOn}${ANSI.italicOn}$1${ANSI.italicOff}${ANSI.boldOff}`
			],
			[
				/(?<![\p{L}\p{N}_])___(?!_|\s)(.+?)(?<!_|\s)___(?![\p{L}\p{N}_])/gu,
				`${ANSI.boldOn}${ANSI.italicOn}$1${ANSI.italicOff}${ANSI.boldOff}`
			],

			// 
			[
				/(?<!\*)\*\*(?!\*|\s)(.+?)(?<!\*|\s)\*\*(?!\*)/g,
				`${ANSI.boldOn}$1${ANSI.boldOff}`
			],
			[
				/(?<![\p{L}\p{N}_])__(?!_|\s)(.+?)(?<!_|\s)__(?![\p{L}\p{N}_])/gu,
				`${ANSI.boldOn}$1${ANSI.boldOff}`
			],

			// 
			[
				/(?<!\*)\*(?!\*|\s)(.+?)(?<!\*|\s)\*(?!\*)/g,
				`${ANSI.italicOn}$1${ANSI.italicOff}`
			],
			[
				/(?<![\p{L}\p{N}_])_(?!_|\s)(.+?)(?<!_|\s)_(?![\p{L}\p{N}_])/gu,
				`${ANSI.italicOn}$1${ANSI.italicOff}`
			],
			
			
			[
				/__(.+?)__/g ,
				`${ANSI.underlineOn}$1${ANSI.underlineOff}`
			],
			[
				/~~(.+?)~~/g ,
				`${ANSI.strikeOn}$1${ANSI.strikeOff}`
			],
			[
				/<u>(.+?)<\/u>/gi ,
				`${ANSI.underlineOn}$1${ANSI.underlineOff}`
			],
			[
				/<kbd>(.+?)<\/kbd>/gi ,
				`${ANSI.dimOn}${ANSI.boldOn}$1${ANSI.dimOff}`
			],
			[
				/<sup>(.+?)<\/sup>/gi ,
				`${ANSI.supOn}$1${ANSI.supOff}`
			],
			[
				/<sub>(.+?)<\/sub>/gi ,
				`${ANSI.subOn}$1${ANSI.subOff}`
			],
			
			[
				/(?<!\*)\*(?!\*|\s)(.+?)(?<!\*|\s)\*(?!\*)/g ,
				`${ANSI.italicOn}$1${ANSI.italicOff}`
			],
			[
				/(?<![\p{L}\p{N}_])_(?!_)(.+?)(?<!_)_(?![\p{L}\p{N}_])/gu,
				`${ANSI.italicOn}$1${ANSI.italicOff}`
			],

			// restore saved codes & escaped
			[
				/\u0000ESC(\d+)\u0000/g ,
				( _, idx ) => escapedChars[ idx ]
			],
			[
				/\u0000CODE(\d+)\u0000/g ,
				( _, idx ) => codeSnippets[ idx ]
			]
		];
		
		rep.map ( ([ re, fs ]) => ( text = text.replace ( re, fs ) ) );

		return this._wrapEmj ( text );
	}
	
	_wrapEmj ( text )
	{
		this._createESRegexp ();
		
		const ANSI = Tool_mdParser.ANSI;

		return text.replace (
			Tool_mdParser.EMJSYM_REGEXP, ( m, ...args ) =>
			{
				const gr = args[ args.length - 1 ];

				return gr.emj 
					? `${ANSI.emjOn}${m}${ANSI.emjOff}` 
					: `${ANSI.symOn}${m}${ANSI.symOff}`
				;
			}
		);
	}

	_isTableLine ( line )
	{
		const trimmed = line.trim ();
		return trimmed.startsWith ( '|' ) && trimmed.endsWith ( '|' ) && trimmed.length > 2;
	}

	_processTable ( lines )
	{
		if ( lines.length < 2 || !this._isSeparatorRow ( lines[1] ) )
		{
			return lines.map ( ( l ) => this._formatLine ( l ) ).join ( '\n' );
		}

		const dataLines = [ lines[0], ...lines.slice ( 2 ) ];

		const rows = dataLines.map ( ( line ) =>
		{
			return this._parseCells ( line ).map ( ( cell ) => this._formatInline ( cell.trim () ) );
		});

		return this._tabTableRenderer ( rows );
	}
	
	_tabTableRenderer ( rows )
	{
		return rows.map ( ( row ) => row && row.join ( '\t' ) ).join ( '\n' );
	}
	
	_isSeparatorRow ( line )
	{
		const cells = this._parseCells ( line );
		return cells.length > 0 && cells.every ( ( c ) => /^:?-+:?$/.test ( c.trim () ) );
	}
	
	_parseCells ( line )
	{
		return line.trim ().slice ( 1, -1 ).split ( /(?<!\\)\|/ );
	}
	
	_createSlug ( title, usedSlugs )
	{
		const base =
			title
			.toLowerCase ()
			.split ( '' )
			.map ( ( ch ) => (
				Tool_mdParser.RU_MAP[ch] !== undefined
					? Tool_mdParser.RU_MAP[ch]
					: ch
			))
			.join ( '' )
			.replace ( /[^a-z0-9]+/g, '-' )
			.replace ( /^-+|-+$/g, '' ) || 'section';

		const count = usedSlugs.get ( base ) || 0;
		usedSlugs.set ( base, count + 1 );

		return count === 0 ? base : `${base}-${count + 1}`;
	}
});
