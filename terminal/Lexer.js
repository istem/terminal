
/**
 * Lexer for Terminal
 * 
 * @author 2026
 */

Registry.put ( class Lexer
{
	static id = 'Lexer';

	static redirects = [ '2>>&1', '2>&1', '>>', '<<', '>', '<'  ];
	
	static parse ( input )
	{
		return Lexer._pipeline ( input ).map ( seg =>
		{
			const tokens = Lexer._tokenize ( seg );

			if ( ! tokens.length )
			{
				return null;
			}
						
			// define wrapper wrappers ...
			let command = tokens.shift(), wrapper = {};

			if ( Registry.has.wrapper ( command ) )
			{
				wrapper = Lexer._ ( command, tokens );
				command = tokens.shift();
			}
			
			if ( ! command )
			{
				throw new Stderr ( "Empty command", 1 );
			}
			
			if ( ~command.indexOf(':') )
			{
				const parts   = command.split(':');
				wrapper.proto = parts.shift();
				command       = parts.join(':');
			}
			
			if ( ! Registry.has.schema ( command ) )
			{
				throw new Stderr ( "Unknown command '" + ( !! wrapper.command ? wrapper.command + ' : ' : '' ) + command + "'", 1 );
			}
			
			const out = Lexer._ ( command, tokens );

			out.wrapper = wrapper;
			out.raw     = seg;

			return out;

		}).filter ( Boolean );
	}
	
	static _ ( command, tokens )
	{
		const { opts, redirects } = Lexer._args ( tokens, Registry.get.schema ( command ) );

		const options = Registry.validate ( command, opts );

		Registry.normalize ( command, options );

		const args = options._ || [];
		delete options._;
		
		return {
			command   : command,
			options   : options,
			args      : args,
			redirects : redirects
		};
	}
	
	static _pipeline ( input )
	{
		const segments = [];
		let cur = '', i = 0, n = input.length, q = null;

		while ( i < n )
		{
			const c = input[i];

			if ( q )
			{
				cur += c;
				if ( q === '"' && c === '\\' && i + 1 < n )
				{
					cur += input[++i];
					i++;
					continue;
				}
				if ( c === q )
				{
					q = null;
				}
				i++;
				continue;
			}

			if ( c === "'" || c === '"' )
			{
				q = c;
				cur += c;
				i++;
				continue;
			}
			if ( c === '\\' && i + 1 < n )
			{
				cur += c + input[++i];
				i++;
				continue;
			}
			if ( c === '|' )
			{
				if ( cur.trim () )
				{
					segments.push ( cur.trim () );
				}
				cur = '';
				i++;
				continue;
			}

			cur += c;
			i++;
		}

		if ( cur.trim () )
		{
			segments.push ( cur.trim () );
		}

		return segments;
	}
	
	static _tokenize ( segment )
	{
		const redirects = Lexer.redirects;
		const fsym     = redirects.map ( (v) => v[0] );
		const tokens   = [];
		let cur = '', has = false, i = 0, n = segment.length, k, f;

		const push = () =>
		{
			if ( has )
			{
				tokens.push ( cur );
			}
			cur = '';
			has = false;
		};

		while ( i < n )
		{
			const c = segment[i];

			if ( c === "'" )
			{   // single quote : no esc
				push();
				has = true;
				i++;

				while ( i < n && segment[i] !== "'" )
				{
					cur += segment[i++];
				}
				push();
				i++;
				continue;
			}

			if ( c === '"' )
			{   // double quote : \" \\ \$ \` only
				push();
				has = true;
				i++;

				while ( i < n && segment[i] !== '"' )
				{
					if (
						segment[i] === '\\' && i + 1 < n
						&&
						'"\\$`'.includes ( segment[i + 1] )
					) {
						cur += segment[i + 1];
						i += 2;
						continue;
					}
					cur += segment[i++];
				}
				push();
				i++;
				continue;
			}

			if ( c === '\\' && i + 1 < n )
			{
				cur += segment[i + 1];
				has = true;
				i += 2;
				continue;
			}

			if ( /\s|\n|\r|\t/.test ( c ) )
			{
				push ();
				i++;
				continue;
			}
			else if ( fsym.includes ( c ) )
			{
				// look ahead for next sym by len operand
				f = false;
				for ( k = 0; k < redirects.length; k++ )
				{
					if ( !f && redirects[k] === segment.slice( i, i + redirects[k].length ) )
					{
						push();
						
						cur = redirects[k];
						f = has = true;

						push();
						
						i += redirects[k].length;
						
						//f = true;
						break;
					}
				}
				if ( f ) continue;
			}

			cur += c;
			has = true;
			i++;
		}

		push ();

		return tokens;
	}

	static _args ( tokens, schema )
	{
		const opts = {}, args = [], redirects = [];
		const put = ( name, value, tok ) =>
		{
			// validate may be here...
			// if strict and not in options throw + token
			// negatable && name.startsWith('no-');
			
			if ( 
				name.startsWith('no-')
				&&
				isNegatable ( name )
				&&
				! value.length
			) {
				name = name.slice(3);
				
				value = isValueOpt ( name ) ? null : false;
			}

			if ( Object.prototype.hasOwnProperty.call ( opts, name ) )
			{
				if ( Array.isArray ( opts[name] ) )
				{
					opts[name].push ( value );
				}
				else
				{
					opts[name] = [ opts[name], value ];
				}
			}
			else
			{
				opts[name] = value;
			}
		};
		
		const schemaOpts = schema.options;
		
		const isSchemaOpt = ( name, key, value ) =>
		{
			if (
				name.startsWith('no-')
				&&
				! schemaOpts[name]
				&&
				!! schemaOpts[ name.slice(3) ]
				&&
				!! schemaOpts[ name.slice(3) ].negatable
			) {
				// no-color    => color : null|false
				// color       => may be value or boolean
				// no-<option> => always null|false
				name = name.slice(3);
				
				if ( key === 'type' )
				{
					if  ( value === 'boolean' )
					{
						return true;
					}
					else if ( value === 'value' )
					{
						return false;
					}
				}
			}
			
			return ( typeof value === 'undefined' )
				? ( !! schemaOpts[name] && schemaOpts[name][key] )
				: ( !! schemaOpts[name] && schemaOpts[name][key] === value )
			;
		};
		
		const isNegatable = ( name ) => isSchemaOpt ( name, 'negatable' );
		const isValueOpt  = ( name ) => isSchemaOpt ( name, 'type', 'value' );
		const isBoolOpt   = ( name ) => isSchemaOpt ( name, 'type', 'boolean' );

		// negative digits is not option
		//const looksLikeOption = ( t ) => t.startsWith ( '-' ) && t !== '-' && !/^-\d+(\.\d+)?$/.test ( t );
		//																		-1..2 : -1 : -1.2
		//const looksLikeOption = ( t ) => t.startsWith ( '-' ) && t !== '-' && !/^-\d+((\.|\.\.|,)\d+((,|-|\.\.)\d+)*)?$/.test ( t );
		const looksLikeOption = ( t ) => t.startsWith ( '-' ) && t !== '-' && !/^-\d+((\.|\.\.|,|\-)\d+)?/.test ( t );

		////////////////////////////////////////////////////////////////////////

		const isWrapper = !! schema.wrapper;
		const sargs = schema.args || [];
		const exPos = [];
		let i = 0, pi = 0;

		while ( i < tokens.length )
		{
			const tok = tokens[i];

			if ( tok === '--' )
			{
				i++;
				
				if ( isWrapper )
				{
					break;
				}
				
				while ( i < tokens.length )
				{
					args.push ( tokens[i++] );
				}
				break;
			}

			// --- long option ---
			if ( tok.startsWith ( '--' ) && tok.length > 2 )
			{
				let rest = tok.slice ( 2 ), name = rest, val = null;

				const eq = rest.indexOf ( '=' );// || rest.indexOf ( ':' /*warn for https:/ */ );

				if ( ~eq )
				{
					name = rest.slice ( 0, eq );
					val = rest.slice ( eq + 1 );
				}


				if ( val !== null )
				{
					put ( name, val, tok );
				}
				else if ( isValueOpt ( name ) )
				{
					if ( i + 1 < tokens.length && ! looksLikeOption ( tokens[i + 1] ) )
					{
						put ( name, tokens[++i], tok );
					}
					else
					{
						put ( name, '', tok );
					}
				}
				else if ( isBoolOpt ( name ) )
				{
					put ( name, '', tok );
				}
				else
				{   // heurist: value? if next token is not opts
					if ( i + 1 < tokens.length && ! looksLikeOption ( tokens[i + 1] ) )
					{
						put ( name, tokens[++i], tok );
					}
					else
					{
						put ( name, '', tok );
					}
				}

				i++;
				continue;
			}

			// --- short option(s) ---
			if ( tok.startsWith ( '-' ) && tok.length > 1 && !/^-\d+(\.\d+)?$/.test ( tok ) )
			{
				const body = tok.slice ( 1 );
				const eq = body.indexOf ( '=' );// || body.indexOf ( ':'/*warn for https:/ */ ); // -o=value

				if ( ~eq )
				{
					put ( body.slice ( 0, eq ), body.slice ( eq + 1 ), tok );
					i++;
					continue;
				}

				if ( isValueOpt ( body ) || isBoolOpt ( body ) )
				{   // exact match by schema
					if ( isValueOpt ( body ) && i + 1 < tokens.length && ! looksLikeOption ( tokens[i + 1] ) )
					{
						put ( body, tokens[++i], tok );
					}
					else
					{
						put ( body, '', tok );
					}
					i++;
					continue;
				}

				
				if ( body.length > 1 )
				{   // -abc or -avalue
					if ( isValueOpt ( body[0] ) )
					{
						put ( body[0], body.slice ( 1 ), tok );
						i++;
						continue;
					}
					
					if ( !! schema.allowCombined )
					{
						for ( const ch of body )
						{
							put ( ch, '', tok ); // -fGh → f, G, h
						}
					}
					else
					{
						put ( body, '', tok );
					}

					i++;
					continue;
				}


				// single short flag : -x
				const name = body;

				if ( isBoolOpt ( name ) )
				{
					put ( name, '', tok );
					i++;
					continue;
				}

				if ( i + 1 < tokens.length && ! looksLikeOption ( tokens[i + 1] ) )
				{
					put ( name, tokens[++i], tok );
				}
				else
				{
					put ( name, '', tok );
				}
				i++;
				continue;
			}

			if ( isWrapper )
			{
				if ( pi < sargs.length )
				{
					const spos = sargs[pi];
					
					if ( ! spos.required )
					{
						let found = -1;
						for ( let p = pi; p < sargs.length; p++ )
						{
							if ( ( ! sargs[p].pattern && ! sargs[p].coerce ) || exPos.includes( p ) ) continue;

							if (
								(
									!! sargs[p].pattern
									&&
									(new RegExp ( sargs[p].pattern )).test ( tok )
								)
								||
								(
									! sargs[p].pattern
									&&
									!! sargs[p].coerce
									//&&
									//! isNaN ( Registry.coerces[ sargs[p].coerce ]( tok ) )
								)
							) {
								let coerceVal = Registry.coerces[ sargs[p].coerce ]( tok );
								if ( ! ( typeof coerceVal === 'number' && isNaN ( coerceVal ) ) )
								{
									found = p;
									break;
								}
							}
						}

						if ( ~found )
						{
							exPos.push ( found );
							pi=found;

							args.push ( tok );
							i++; pi ++;//= found;

							if ( pi >= sargs.length )
							{
								break;
							}
							continue;
						}
						else
						{
							//i--;
							break;
						}
					}
					
					args.push ( tok );

					i++; pi++;
					
					if ( pi >= sargs.length )
					{
						break;
					}
					continue;
				}
				break;
			}
			
			args.push ( tok );
			
			i++;
			
			if ( !! schema.multipleFirstArg )
			{
				while ( i < tokens.length )
				{
					const tok = tokens[i];
					args.push ( tokens[i++] );
				}
			}
		}

		if ( isWrapper && tokens.length )
		{
			tokens.splice ( 0, i );
		}

		let l = args.length;
		while ( l-- )
		{

			if ( Lexer.redirects.includes( args[l] ) )
			{
				redirects.push ( args.splice (l) );
			}
		}

		if ( redirects.length )
		{
			redirects.reverse();
			//args.redirects = redirects;
		}

//		if ( args.length )
//		{
			opts._ = args;
//		}

		return { opts, redirects };
	}
});