
/* 
 * Tool Text Utils for Terminal Command
 * 
 * @author me 2026
 */

Registry.put ( class Tool_text
{
	static tool = 'text';
	
	/**
	 * @var Command
	 */
	parent; 
	
	constructor ( parent )
	{
		this.parent = parent;
		
		this.ansi0  = this.parent.ansi0;
		this.indent = this.parent.indent;
	}
	
	destructor ()
	{
		this.ansi0  = 
		this.indent =
		this.parent = null;
	}


	static ESC_CHAR   = '\x1B';
    static CSI_PREFIX = '\x1B[';
    static RESET_ANSI = '\x1B[0m';

	static TABLE_INDENT  = 0;
	static TABLE_COL_GAP = 2;
	static TABLE_MAX_KEY_RATIO = 0.30;

    static ANSI_REGEX = new RegExp (
        '('
		+ Tool_text.ESC_CHAR
		+ '(?:[@-Z\\\\-_]|\\[[0-?]*[ -/]*[@-~]|\\][^\\x07'
		+ Tool_text.ESC_CHAR
		+ ']*(?:\\x07|'
		+ Tool_text.ESC_CHAR
		+ '\\\\)))',
        'g'
    );
	
	static WRAPPED_EMJ = true;
	static WRAPPED_SYM = true;
	
	static EMOJI_TEST_REGEXP   = /\p{Emoji_Presentation}/u;	
	static COMPLEX_TEST_REGEXP = /[\u00AD\u0300-\u036F\u1100-\u1FFF\u200B-\u200F\u2028-\u202F\u2060-\u206F\u2300-\u24FF\u2600-\uFFFF]/;
	static GRAPHEME_REGEXP     = /(?:\p{RI}\p{RI}|\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F\u20E3?|[\u{E0020}-\u{E007E}]+\u{E007F})?(?:\u200D\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F\u20E3?|[\u{E0020}-\u{E007E}]+\u{E007F})?)*)|[\s\S]\p{M}*/gu;
	
	static CTRL_REGEXP  = /[\x00-\x1F\x7F-\x9F]/;
	static CTRLS_REGEXP = /[\x00-\x1F\x7F-\x9F]/g;
	
    static ANSI_RESET_MAP =
	{
        22: [ 1, 2 ],
        23: [ 3 ],
        24: [ 4 ],
        25: [ 5, 6 ],
        27: [ 7 ],
        28: [ 8 ],
        29: [ 9 ],
		10: [ 11, 12 ],
        39: [ 30, 31, 32, 33, 34, 35, 36, 37, 38, 90, 91, 92, 93, 94, 95, 96, 97 ],
        49: [ 40, 41, 42, 43, 44, 45, 46, 47, 48, 100, 101, 102, 103, 104, 105, 106, 107 ],
		54: [ 51 ],
		75: [ 73, 74 ],
		0: [
			1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12,
			30, 31, 32, 33, 34, 35, 36, 37, 38, 90, 91, 92, 93, 94, 95, 96, 97,
			40, 41, 42, 43, 44, 45, 46, 47, 48, 100, 101, 102, 103, 104, 105, 106, 107,
			51
		]
    };

    static SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter
        ? new Intl.Segmenter ( undefined, { granularity: 'grapheme' } )
        : null;
	
	
	strlen ( str )
	{
		return this._strwidth ( str );
	}
		
	split ( line, width )
	{
		width = width || this.parent.terminal.grid.cols;
		
		return this.hasComplexChars ( line ) 
			? this._splitComplex ( line, width )
			: this._splitSimple ( line, width )
		;
	}

	center ( line, width, space, notrim )
	{
		width = width || this.parent.terminal.grid.cols;

		return this.hasComplexChars ( line ) 
			? this._centerComplex ( line, width, space, notrim )
			: this._centerSimple ( line, width, space, notrim )
		;
	}
		
	fprint ( func, start, shiftStart, shiftEnd, scroll )
	{
		let cols = this.parent.terminal.grid.cols;
		let rows = this.parent.terminal.grid.rows - 1 - ( shiftStart || 0 );

		let top  = rows;

		if ( !! shiftEnd )
		{
			rows -= shiftEnd;
		}
		
		start = start || 0;

		for ( let i = start; i < (start + rows); i++ )
		{
			const str = func ( i );
			const scrollbar = (
				! scroll
					? ''
					: (
						( scroll.pos === 'right' )
							? this.indent ( cols - this.strlen ( str ) ) 
							: ''
						)
						+ this._scrollbar ( scroll.shift + i, scroll )
						+ ( scroll.pos === 'right' ? '' : ' ' )
				);

			this.parent.print (
				  ( ( ! scroll || scroll.pos === 'right' ) ? '' : scrollbar )
				+ str
				+ ( ( scroll && scroll.pos === 'right' ) ? scrollbar : '' ),
				! this._firstPrint ? top-- : 0
			);
		}

		if ( this._firstPrint ) this._firstPrint = false;
	}
	
	scrollbar ( totalLines, currentLine, shiftStart )
	{
		let rows = this.parent.terminal.grid.rows - 1 - ( shiftStart || 0 );
		
		const k = ( rows / totalLines );

		let top = parseInt ( k * rows);
		let bar = currentLine + parseInt ( k * currentLine );

		if ( ! top ) top = 1;
		if ( ( top + bar ) >= totalLines ) bar--;
		
		return {
			pos   : 'right',
			top   : top,
			bar   : bar,
			shift : 0,
			track : '·', 
			slide : '┃',		// '⬞':'║'
			ansi1 : '\x1B[2m',
			ansi0 : '\x1B[22m',
		};
	}
	
	_scrollbar ( i, scroll )
	{
		return (
			( ( i > scroll.top + scroll.bar ) || ( i < scroll.bar ))
				? `${scroll.ansi1}${scroll.track}${scroll.ansi0}`
				: `${scroll.ansi1}${scroll.slide}${scroll.ansi0}`
		);
	}

	_firstPrint = true;
	
	cls ()
	{
		this.fprint ( () => ' ' );
	}
	
	splitJson ( line )
	{
		if ( typeof line !== 'string' )
		{
			return [ line ];
		}
		
		let json;
		try { json = JSON.parse ( line ); } catch ( e ) { }

		return json 
			? JSON.stringify (
					json,
					null,
					( (this.parent.terminal.grid.tabSize | 0) || 4 )
				).split ( /\r?\n/ ) 
			: [ line ];
	}

	// Safe first uppercase letter
	firstUpper ( str )
	{
		const tokens = str.split ( Tool_text.ANSI_REGEX );
		
		for ( let i = 0; i < tokens.length; i++ )
		{
			if ( ! tokens[i] || tokens[i].startsWith ( Tool_text.ESC_CHAR ) )
			{
				continue;
			}
			
			const f = String.fromCodePoint ( tokens[i].codePointAt(0) );
			tokens[i] = f.toUpperCase() + tokens[i].slice ( f.length );
			
			break;
		}
		
		return tokens.join ('');
	}
	
	// Safe crop by visual sym-width and save ansi-codes
	crop ( line, width )
	{
		const tokens = line.split ( Tool_text.ANSI_REGEX );

		const opened = [];
		const out    = [];
		
		let w = 0;
		
		for ( const token of tokens )
		{
			if ( ! token ) continue;
			
			if ( token.startsWith ( Tool_text.ESC_CHAR ) )
			{
				if (
					token.startsWith ( Tool_text.CSI_PREFIX )
					&&
					token.endsWith ( 'm' ) 
				) {
					const params = token.slice ( 2, -1 ).split ( ';' )
						.map ( ( v) =>
							(
								Number(v)
								&&
								this._ansiBuffer ( v, opened )
							));
				}

				out.push ( token );
				continue;
			}
			
			const gw = this._strwidth ( token );
			
			if ( w + gw > width )
			{
				out.push ( this._truncate ( token, ( width - w ) ) );
				break;
			}
			
			out.push ( token );
			w += gw;
		}

		return out.join ('') + this._ansiClose ( opened );
	}
	
	// Format table
	table ( tableString, width )
	{
		if ( ! tableString || width <= 0 ) return [];

		const indent = Tool_text.TABLE_INDENT;
		const colGap = Tool_text.TABLE_COL_GAP;
		const maxKeyRatio = Tool_text.TABLE_MAX_KEY_RATIO;

		const rawLines = tableString.split ( '\n' ).filter ( ( l ) => l.length > 0 );
		
		if ( rawLines.length === 0 ) return [];

		const matrix   = rawLines.map ( ( line ) => line.split ( '\t' ) );
		const headers  = matrix[ 0 ];
		const rows     = matrix.slice ( 1 );

		const colCount = headers.length;
		const usableWidth = Math.max ( 20, width - indent );

		const idealWidths = new Array ( colCount ).fill ( 1 );
		for ( const row of matrix )
		{
			for ( let c = 0; c < colCount; c++ )
			{
				const w = this._strwidth ( row[ c ] || '' );

				if ( w > idealWidths[ c ] )
				{
					idealWidths[ c ] = w;
				}
			}
		}

		const totalGaps = Math.max ( 0, colCount - 1 ) * colGap;
		const totalIdealWidth = idealWidths.reduce ( ( a, b ) => a + b, 0 ) + totalGaps;
		const minComfortableWidth = colCount * 14 + totalGaps;

		if (
			colCount <= 4
			&&
			(
				totalIdealWidth <= usableWidth
				||
				usableWidth >= minComfortableWidth
			)
		) {
			return this._renderCompactGrid ( headers, rows, idealWidths, usableWidth, indent, colGap );
		}

		return this._renderCards ( headers, rows, usableWidth, indent, maxKeyRatio );
	}

	// Check complex chars (diactric, cjk, emoji...)
	hasComplexChars ( str )
	{
		return Tool_text.COMPLEX_TEST_REGEXP.test ( str );
	}

	_tab ( text, tabSize )
	{
		if ( typeof text !== 'string' )
		{
			return text;
		}
		
		const tab = new Array ( ( tabSize || (this.parent.terminal.grid.tabSize|0) || 4) + 1 ).join(' ');
		
		return text.replace( /\t/g, tab );
	}
	
	_centerSimple ( line, width, space, notrim )
	{
		line = this._tab ( notrim ? line.toString() : line.toString().trim() );
		
		if ( line.length > width )
		{
			return this._splitSimple ( line, width )
					.map ( ( t, i ) => this._centerSimple ( t, width, space, !i )[0] );
		}
		
		let half = (( width - line.length ) / 2) | 0;

		return [
			this.indent ( half +1, space )
			+ line
			+ this.indent ( width - line.length - half + 1, space )
		];
	}
	
	_centerComplex ( line, width, space, notrim )
	{
		line = this._tab ( notrim ? line.toString() : line.toString().trim() );

		if ( this.strlen ( line ) > width )
		{
			return this._splitComplex ( line, width )
					.map ( ( t, i ) => this._centerComplex ( t, width, space, !i )[0] );
		}
		
		let len = this.strlen ( line );
		let half = (( width - len ) / 2) | 0;

		return [
			this.indent ( half +1, space )
			+ line
			+ this.indent ( width - len - half + 1, space )
		];
	}
	
	_ansiBuffer ( code, store )
	{
		code = Number ( code );
		if ( !! Tool_text.ANSI_RESET_MAP [ code ] )
		{
			Tool_text.ANSI_RESET_MAP [ code ].map ( ( tg ) =>
			{
				while (
					store.length
					&&
					store.includes ( tg )
				) {
					store.pop();
				}
			});
		}
		else
		{
			store.push ( code );
		}
	}
	
	_ansiClose ( store )
	{
		const closed = [];

		while ( store.length )
		{
			const code = store.pop();
			let close;

			for ( let k in Tool_text.ANSI_RESET_MAP )
			{
				if (
					Number(k)
					&&
					Tool_text.ANSI_RESET_MAP [ k ].includes ( code )
				) {
					close = k;
					break;
				}
			}
			if ( close )
			{
				closed.push ( `${Tool_text.CSI_PREFIX}${close}m` );
			}
		}

		return closed.join ('');
	};
	
	_splitSimple ( line, width )
	{
		let text = this._tab ( line.toString() );
		
		const esc = Tool_text.ESC_CHAR;
		const len = text.length;
		let i = 0, j = 0, p = 0;
		
		const open = [];
		const out  = [];
		let prev   = '';
		
		const rem = ( start, end ) =>
		{
			const del = [];

			while ( start < end )
			{
				if (
					text[start] === esc
					&&
					( start+1 ) < end
					&&
					text[start+1] === '['
				) {
					let k = start;

					while ( start < end && text[start] !== 'm' ) start++;
					if ( start <= end )
					{
						text.slice ( k+2, start ).split (';')
							.map ( (v) => (
								Number(v)
								&&
								this._ansiBuffer ( Number(v), del )
							));
					}
				}
				start++;
			}

			for ( let i = open.length-1; i >= 0 && del.length; i-- )
			{
				const ind = del.indexOf ( open[i] );
				if ( ! ~ind ) continue;

				open.splice ( i, 1 );
				del.splice ( ind, 1 );
			}
		};

		const pop = () => open.map ( ( c ) => `${esc}[${c}m` ).join('');
		const fin = () => this._ansiClose ( open.slice() );
		
		while ( i < len )
		{
			if (
				text[i] === esc
				&&
				( i+1 ) < len
				&&
				text[i+1] === '['
			) {
				let k = i;
				
				while ( i < len && text[i] !== 'm' ) i++;
				if ( i <= len )
				{
					text.slice ( k+2, i ).split (';')
						.map ( (v) => (
							Number(v)
							&&
							this._ansiBuffer ( Number(v), open )
						));
				}
				i++;
				continue;
			}

			if ( j >= width )
			{
				let txt = text.slice ( p, i );
				let ind = txt.lastIndexOf (' ');
				
				if (
					[' ','\n','\t'].includes ( text[i] || '' )
					&&
					! open.length
				) {
					ind = -1;
					i++;
				}

				if ( ~ind )
				{
					out.push ( prev + txt.slice ( 0, ind ) + fin() );
					rem ( p + ind, i );
					i = p + ind + 1;
				}
				else
				{
					out.push ( prev + txt + fin() );
				}

				prev = pop();
				
				j = 0;
				p = i;
				continue;
			}

			j++;
			i++;
		}

		if ( j ) out.push ( prev + text.slice ( p ) + fin() );
		
		if ( out.length > 1 && out[ out.length -1 ].trim() === '' )
		{
			out.pop();
		}

		return out;
	}

	_splitComplex ( line, width )
    {
		if ( ! line || width <= 0 ) return [];

		let text = this._tab ( line.toString() );
		
		const lines = []
		const activeStyles = new Set ();

		let lineText = '';
		let lineWidth = 0;

		// true  - begin str
		// false - into str or force line break
		let preserveLeadingSpace = true;

		// buffer of deffered spaces
		let pendingSpace = null;

		// buffer current word
		let wordText = '';
		let wordWidth = 0;
		let wordAnsi = Array.of ();

		const flushLine = ( isHardBreak = true, isExplicitNewline = false ) =>
		{
			if ( pendingSpace )
			{
				if (
					pendingSpace.keepAtEnd
					&&
					lineWidth + pendingSpace.width <= width
				) {
					lineText += pendingSpace.text;
					lineWidth += pendingSpace.width;
				}
				else if ( pendingSpace.ansi )
				{
					lineText += pendingSpace.ansi;
				}
				pendingSpace = null;
			}

			if (
				activeStyles.size > 0
				&&
				lineText.length > 0
				&&
				! lineText.endsWith ( Tool_text.RESET_ANSI )
			) {
				lineText += Tool_text.RESET_ANSI;
			}

			lines.push ( lineText );
			lineText = isHardBreak && activeStyles.size > 0
							? Array.from ( activeStyles ).join ( '' )
							: '';
			lineWidth = 0;
			preserveLeadingSpace = isExplicitNewline;
		};

		const hardSliceWord = () =>
		{
			const tokens = wordText.split ( Tool_text.ANSI_REGEX );
			for ( const t of tokens )
			{
				if ( ! t ) continue;
				
				if ( t.startsWith ( Tool_text.ESC_CHAR ) )
				{
					this._updateActiveStyles ( activeStyles, t );
					lineText += t;
					continue;
				}

				if ( ! this.hasComplexChars ( t ) )
				{
					for ( let i = 0; i < t.length; i++ )
					{
						const ch = t[ i ];
						const cp = ch.charCodeAt ( 0 );
						const w = ( cp > 0x1F && !( cp >= 0x7F && cp <= 0x9F ) ) ? 1 : 0;

						if ( lineWidth > 0 && lineWidth + w > width )
						{
							flushLine ( true, false );
						}

						lineText += ch;
						lineWidth += w;
					}
				}
				else
				{
					const seg = Tool_text.SEGMENTER;

					if ( seg )
					{
						for ( const { segment } of Tool_text.SEGMENTER.segment ( t ) )
						{
							const gw = this._getGraphemeWidth ( segment );

							if ( lineWidth > 0 && lineWidth + gw > width )
							{
								flushLine ( true, false );
							}

							lineText  += segment;
							lineWidth += gw;
						}
					}
					else
					{
						for ( const ch of t )
						{
							const gw = this._getGraphemeWidth ( ch );

							if ( lineWidth > 0 && lineWidth + gw > width )
							{
								flushLine ( true, false );
							}

							lineText  += ch;
							lineWidth += gw;
						}
					}
				}
			}

			preserveLeadingSpace = false;
		};

		const commitWord = () =>
		{
			if ( ! wordText ) return;

			const spaceWidth = pendingSpace ? pendingSpace.width : 0;

			if ( lineWidth + spaceWidth + wordWidth <= width )
			{
				if ( pendingSpace )
				{
					lineText += pendingSpace.text + pendingSpace.ansi;
					lineWidth += pendingSpace.width;
					pendingSpace = null;
				}

				for ( const code of wordAnsi )
				{
					this._updateActiveStyles ( activeStyles, code );
				}
				
				lineText += wordText;
				lineWidth += wordWidth;
				preserveLeadingSpace = false;
			}
			else if ( wordWidth <= width )
			{
				if ( lineWidth > 0 || pendingSpace )
				{
					flushLine ( true, false );
				}

				for ( const code of wordAnsi )
				{
					this._updateActiveStyles ( activeStyles, code );
				}
				
				lineText += wordText;
				lineWidth += wordWidth;
				preserveLeadingSpace = false;
			}
			else
			{
				if ( lineWidth > 0 || pendingSpace )
				{
					flushLine ( true, false );
				}

				hardSliceWord ();
			}

			wordText = '';
			wordWidth = 0;
			wordAnsi.length = 0;
		};

		const tokens = text.split ( Tool_text.ANSI_REGEX );

		for ( const token of tokens )
		{
			if ( ! token ) continue;

			if ( token.startsWith ( Tool_text.ESC_CHAR ) )
			{
				if ( wordText )
				{
					wordText += token;
					wordAnsi.push ( token );
				}
				else if ( pendingSpace )
				{
					this._updateActiveStyles ( activeStyles, token );
					pendingSpace.ansi += token;
					pendingSpace.keepAtEnd = pendingSpace.keepAtEnd || this._hasBackgroundOrBoxStyle ( activeStyles );
				}
				else if ( preserveLeadingSpace )
				{
					this._updateActiveStyles ( activeStyles, token );
					lineText += token;
				}
				else
				{
					wordText += token;
					wordAnsi.push ( token );
				}
				continue;
			}

			const parts = token.split ( /([ \n])/g );

			for ( const part of parts )
			{
				if ( ! part ) continue;
				
				if ( part === '\n' )
				{
					commitWord ();
					flushLine ( true, true );
				}
				else if ( part === ' ' )
				{
					commitWord ();

					if ( preserveLeadingSpace )
					{
						if ( lineWidth + 1 > width )
						{
							flushLine ( true, false );
						}
						lineText += ' ';
						lineWidth += 1;
						continue;
					}

					// if forced line breaked - ignore tailing space
					if ( lineWidth === 0 && ! pendingSpace )
					{
						continue;
					}

					// ending space - save it for end str below
					const keepAtEnd = this._hasBackgroundOrBoxStyle ( activeStyles );
					if ( pendingSpace )
					{
						pendingSpace.text += ' ';
						pendingSpace.width += 1;
						pendingSpace.keepAtEnd = pendingSpace.keepAtEnd || keepAtEnd;
					}
					else
					{
						pendingSpace = { text: ' ', width: 1, ansi: '', keepAtEnd };
					}
				}
				else
				{
					wordText += part;
					wordWidth += this._strwidth ( part );
				}
			}
		}

		commitWord ();
		if ( lineText.length > 0 || pendingSpace )
		{
			flushLine ( false, false );
		}

		return lines;
	}
	
	// Calc visual width
	_strwidth ( str )
	{
		str = this.ansi0 ( str );

		if ( ! this.hasComplexChars ( str ) )
		{
			return Tool_text.CTRL_REGEXP.test ( str )
				? str.length - str.match ( Tool_text.CTRLS_REGEXP ).length
				: str.length;
		}

		let w = 0;
		const seg = Tool_text.SEGMENTER;
		
		if ( seg )
		{
			for ( const { segment } of Tool_text.SEGMENTER.segment ( str ) )
			{
				w += this._getGraphemeWidth ( segment );
			}
		}
		else
		{
			const astr = str.match ( Tool_text.GRAPHEME_REGEXP ) || str;

			for ( const ch of astr )
			{
				if ( /^[0-9#*]\uFE0F?\u20E3$/.test( ch ) )
				{
					w += 1;
				}
				else
				{
					w += this._getGraphemeWidth ( ch );
				}
			}
		}

		return w;
	}

	_getGraphemeWidth ( grapheme )
	{
		const cp = grapheme.codePointAt ( 0 );

		if (
			cp <= 0x1F
			||
			( cp >= 0x7F && cp <= 0x9F )
			||
			cp === 0x200B
			||
			cp === 0x200D
			||
			cp === 0xFE0F
		) {
			return 0;
		}
		
		if (
			grapheme.length > 1
			&&
			(
				grapheme.includes ( '\u200D' )
				||
				grapheme.includes ( '\uFE0F' )
			)
		) {
			return 2;
		}
		
		if (
			( cp >= 0x1100 && cp <= 0x115F )
			||
			( cp >= 0x231A && cp <= 0x231B )
			||
			( cp >= 0x23E9 && cp <= 0x23F3 )
			||
			( cp >= 0x2600 && cp <= 0x27BF && ! Tool_text.WRAPPED_SYM )
			||
			( cp >= 0x2600 && cp <= 0x27BF && Tool_text.WRAPPED_SYM && Tool_text.EMOJI_TEST_REGEXP.test ( grapheme ) )
			||
			( cp >= 0x2E80 && cp <= 0xA4CF && cp !== 0x303F )
			||
			( cp >= 0xAC00 && cp <= 0xD7A3 )
			||
			( cp >= 0xF900 && cp <= 0xFAFF )
			||
			( cp >= 0xFE10 && cp <= 0xFE19 )
			||
			( cp === 0xFFFD || ( cp >= 0xFF00 && cp <= 0xFF60 ) )
			||
			( cp >= 0x1F000 && cp <= 0x1FAFF )
		) {
			return 2;
		}
		
		return 1;
	}

	_hasBackgroundOrBoxStyle ( activeStyles )
	{
		for ( const code of activeStyles )
		{
			const params = code.slice ( 2, -1 ).split ( ';' ).map ( Number );
			for ( const p of params )
			{
				if (
					p === 4 || p === 7 || p === 9
					||
					( p >= 40 && p <= 48 )
					||
					( p >= 100 && p <= 107 )
				) {
					return true;
				}
			}
		}
		return false;
	}

	_updateActiveStyles ( activeStyles, code )
	{
		if ( ! code.startsWith ( Tool_text.CSI_PREFIX ) && code.endsWith ( 'm' ) ) return;

		const rawParams = code.slice ( 2, -1 );

		if ( rawParams === '' || rawParams === '0' )
		{
			activeStyles.clear ();
			return;
		}

		const params = rawParams.split ( ';' ).map ( Number );
		let isPureReset = false;

		for ( const p of params )
		{
			const toRemove = Tool_text.ANSI_RESET_MAP[ p ];
			if ( toRemove )
			{
				isPureReset = true;
				for ( const existing of Array.from ( activeStyles ) )
				{
					const exParams = existing.slice ( 2, -1 ).split ( ';' ).map ( Number );
					if ( exParams.some ( ( ep ) => toRemove.includes ( ep ) ) )
					{
						activeStyles.delete ( existing );
					}
				}
			}
		}

		if ( ! isPureReset )
		{
			activeStyles.add ( code );
		}
	}

	// Safe crop clean str
	_truncate ( str, targetWidth )
	{		
		let res = '';
		let w = 0;
		
		const seg = Tool_text.SEGMENTER;
		
		if ( seg )
		{
			for ( const { segment } of Tool_text.SEGMENTER.segment ( str ) )
			{
				const gw = this._getGraphemeWidth ( segment );
				
				if ( w + gw > targetWidth ) break;
				
				res += segment;
				w   += gw;
			}
		}
		else
		{
			for ( const ch of str )
			{
				const gw = this._getGraphemeWidth ( ch );
				
				if ( w + gw > targetWidth ) break;
				
				res += ch;
				w   += gw;
			}
		}
		
		return res;
	}

	_renderCompactGrid ( headers, rows, idealWidths, usableWidth, indent, colGap )
	{
		const colCount  = headers.length;
		const indentStr = ' '.repeat ( indent );
		const gapStr    = ' '.repeat ( colGap );

		const availableForText = usableWidth - Math.max ( 0, colCount - 1 ) * colGap;

		const colWidths  = new Array ( colCount ).fill ( 0 );
		const totalIdeal = idealWidths.reduce ( ( a, b ) => a + b, 0 );

		if ( totalIdeal <= availableForText )
		{
			for ( let c = 0; c < colCount; c++ )
				colWidths[ c ] = idealWidths[ c ];
		}
		else
		{
			const locked = new Array ( colCount ).fill ( false );

			let remWidth = availableForText;
			let remCols = colCount;
			let changed = true;

			while ( changed && remCols > 0 )
			{
				changed = false;
				const share = Math.floor ( remWidth / remCols );
				for ( let c = 0; c < colCount; c++ )
				{
					if ( ! locked[ c ] && idealWidths[ c ] <= share )
					{
						colWidths[ c ] = idealWidths[ c ];
						locked[ c ] = true;
						remWidth -= idealWidths[ c ];
						remCols--;
						changed = true;
					}
				}
			}

			if ( remCols > 0 )
			{
				let wideSum = 0;
				for ( let c = 0; c < colCount; c++ )
					if ( !locked[ c ] )
						wideSum += idealWidths[ c ];

				let used = 0;
				let lastIdx = -1;
				for ( let c = 0; c < colCount; c++ )
				{
					if ( ! locked[ c ] )
					{
						lastIdx = c;
						const w = Math.max ( 6, Math.floor ( ( idealWidths[ c ] / wideSum ) * remWidth ) );

						colWidths[ c ] = w;
						used += w;
					}
				}
				if ( lastIdx !== -1 )
					colWidths[ lastIdx ] += ( remWidth - used );
			}
		}

		const isNumericCol = headers.map ( ( _, c ) =>
		{
			if ( rows.length === 0 ) return false;

			return rows.every ( ( r ) =>
			{
				const clean = ( r[ c ] || '' ).trim ();
				return clean === '' || /^[\d\s.,+-]+[%₽$€]?$/.test ( clean );
			});
		});

		const pad = ( text, width, alignRight ) =>
		{
			const diff = Math.max ( 0, width - this._strwidth ( text ) );
			return alignRight ? ' '.repeat ( diff ) + text : text + ' '.repeat ( diff );
		};

		const renderGridRow = ( cells, isHeader = false ) =>
		{
			const wrapped = cells.map ( ( text, c ) =>
			{
				const lines = this.split ( text || '', colWidths[ c ] );
				return lines.length > 0 ? lines : [''];
			} );

			const height = wrapped.reduce ( ( max, arr ) => Math.max ( max, arr.length ), 1 );
			const res = Array.of ();

			for ( let lineIdx = 0; lineIdx < height; lineIdx++ )
			{
				const parts = Array.of ();
				for ( let c = 0; c < colCount; c++ )
				{
					const raw = wrapped[ c ][ lineIdx ] || '';
					parts.push ( pad ( raw, colWidths[ c ], !isHeader && isNumericCol[ c ] ) );
				}
				res.push ( indentStr + parts.join ( gapStr ) );
			}
			return res;
		};

		const out = [];
		out.push ( ...renderGridRow ( headers, true ) );

		const totalLineWidth = colWidths.reduce ( ( a, b ) => a + b, 0 ) + Math.max ( 0, colCount - 1 ) * colGap;
		out.push ( indentStr + '-'.repeat ( totalLineWidth ) );

		for ( const row of rows )
		{
			out.push ( ...renderGridRow ( row, false ) );
		}

		return out;
	}

	_renderCards ( headers, rows, usableWidth, indent, maxKeyRatio )
	{
		const indentStr = ' '.repeat ( indent );
		const innerIndent = indentStr + '  ';

		const maxAllowedKeyWidth = Math.max ( 8, Math.floor ( usableWidth * maxKeyRatio ) );

		let actualKeyWidth = 0;
		for ( const h of headers )
		{
			const w = this._strwidth ( ( h || '' ).trim () );
			if ( w > actualKeyWidth )
				actualKeyWidth = w;
		}

		actualKeyWidth = Math.min ( actualKeyWidth, maxAllowedKeyWidth );

		const keyColumnFullWidth = actualKeyWidth + 3;

		const truncated = [];
		const formattedKeys = headers.map ( ( h ) =>
			this._formatCardKey ( h || '', actualKeyWidth, keyColumnFullWidth, truncated )
		);

		const valueMaxWidth = Math.max ( 12, usableWidth - keyColumnFullWidth - 2 );
		const emptyKeyPad = ' '.repeat ( keyColumnFullWidth );

		const out = [];

		for ( let r = 0; r < rows.length; r++ )
		{
			const numStr = ` ${r + 1} `;
			const dashCount = Math.max ( 4, usableWidth - numStr.length );
			out.push ( `${indentStr}${numStr}${'-'.repeat ( dashCount )}` );

			const row = rows[ r ];
			for ( let c = 0; c < headers.length; c++ )
			{
				const val = ( row[ c ] || '' ).trim ();
				const displayVal = val.length > 0 ? val : '-';

				const keyLines = formattedKeys[ c ];
				const valLines = this.split ( displayVal, valueMaxWidth );

				if ( valLines.length === 0 ) valLines.push ( '' );

				const blockHeight = Math.max ( keyLines.length, valLines.length );

				for ( let lineIdx = 0; lineIdx < blockHeight; lineIdx++ )
				{
					const leftPart = keyLines[ lineIdx ] !== undefined ? keyLines[ lineIdx ] : emptyKeyPad;
					const rightPart = valLines[ lineIdx ] !== undefined ? valLines[ lineIdx ] : '';

					out.push ( `${innerIndent}${leftPart}${rightPart}` );
				}
			}

			if ( r < rows.length - 1 )
			{
				out.push ( '' );
			}
		}

		if ( truncated.length )
		{
			const mark = '[…] ';
			const markCount = Math.max ( 4, usableWidth - mark.length );

			out.push ( `${indentStr}${mark}${'-'.repeat ( markCount )}` );
			
			for ( let i = 0; i < truncated.length; i++ )
			{
				this.split ( ` ${i+1}) ` + truncated[i], usableWidth ).forEach( ( h ) => out.push ( h ) );
			}
		}

		return out;
	}
	
	_formatCardKey ( rawHeader, maxKeyWidth, keyColumnFullWidth, truncated )
	{
		const clean = rawHeader.trim ();
		const wrapped = this.split ( clean, maxKeyWidth );

		if ( wrapped.length === 0 )
		{
			return [ ':' + ' '.repeat ( Math.max ( 0, keyColumnFullWidth - 1 ) ) ];
		}

		if ( wrapped.length === 1 )
		{
			const line = wrapped[ 0 ] + ':';
			const pad = Math.max ( 0, keyColumnFullWidth - this._strwidth ( line ) );
			return [ line + ' '.repeat ( pad ) ];
		}

		const firstLine = wrapped[ 0 ];
		const firstPad = Math.max ( 0, keyColumnFullWidth - this._strwidth ( firstLine ) );

		let secondLine = wrapped[ 1 ];
		if ( wrapped.length > 2 || this._strwidth ( secondLine ) >= maxKeyWidth )
		{
			truncated.push ( clean );
			secondLine = this._truncate ( secondLine, Math.max ( 1, maxKeyWidth - 1 ) ) + '…';
		}
		secondLine += ':';

		const secondPad = Math.max ( 0, keyColumnFullWidth - this._strwidth ( secondLine ) );

		return [
			firstLine + ' '.repeat ( firstPad ),
			secondLine + ' '.repeat ( secondPad )
		];
	}

	static EMJSYM_REGEXP;
	static BIDIEX_REGEXP = /[\u00AD\u202A-\u202E\u2066-\u2069]/g;
	static SPACES_REGEXP = /[\u00A0\u2000-\u200A\u202F\u205F]/g;

	clean ( text )
	{
		this._createESRegexp ();
		
		const ANSI = {
			emjOn  : '\x1B[11m',
			emjOff : '\x1B[10m',
			symOn  : '\x1B[12m',
			symOff : '\x1B[10m'
		};
		
		return text
			.replace ( Tool_text.BIDIEX_REGEXP, '' )
			.replace ( Tool_text.SPACES_REGEXP, ' ' )
			.replace (
				Tool_text.EMJSYM_REGEXP, ( m, ...args ) =>
				{
					const gr = args[ args.length - 1 ];

					return gr.emj 
						? `${ANSI.emjOn}${m}${ANSI.emjOff}` 
						: `${ANSI.symOn}${m}${ANSI.symOff}`
					;
				}
			);
	}

	_createESRegexp ()
	{
		if ( Tool_text.EMJSYM_REGEXP ) return;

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
		
		Tool_text.EMJSYM_REGEXP = new RegExp ( `(?<emj>${re2})|(?<sym>${re1})`, r.flags );
	}
});