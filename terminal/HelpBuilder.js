
/** 
 * Help Builder for Terminal Commands
 * 
 * @author me 2026
 */

Registry.put ( class HelpBuilder
{	
	static id = 'HelpBuilder';

	static all ()
	{
		const list = [];
		const schemas = Registry.list.schemas ();
		const max = HelpBuilder._max ( schemas );

		schemas.forEach ( ( command ) =>
		{
			const schema = Registry.get.schema ( command );
			let desc = schema.description || '';
			
			list.push (
				command
				+ HelpBuilder._rpt ( max - command.length )
				+ ' '
				+ ( schema.wrapper ? '*' : ' ' )
				+ ( desc ? desc.slice(0,1).toUpperCase() + desc.slice(1) : '' )
			);
		});

		return list;
	}
	
	static one ( command )
	{
		if ( ! Registry.has.schema ( command ) )
		{
			return { head : `'${command}' not found` };
		}
		
		const schema = Registry.get.schema ( command );
		
		const help = {};
		
		let max = 20;
		let desc = schema.description || '';
		
		help.head    = command
				+ ( schema.version ? ' v' + schema.version : '' )
				+ ( desc ? ' - ' + ( desc.slice(0,1).toLowerCase() + desc.slice(1) ) : '' );
		help.help = schema.help || '';
		help.usage   = command; //... + if options '[options]' + if args <argname> <argname>...
		help.options = [];
		help.args    = [];
		help.examples = schema.examples ? ( Array.isArray ( schema.examples ) ? schema.examples : [schema.examples] ): [];
		help.max     = { options: 20, args: 20 };
		
		if ( Object.keys ( schema.options ).length )
		{
			const opts = Object.fromEntries (
				Object.entries ( schema.options ).sort ( ( [ ka, va ], [ kb, vb ] ) =>
				{
					const ga = ( ka.length < 2 ) ? 0 : 1;
					const gb = ( kb.length < 2 ) ? 0 : 1;
					if ( ga !== gb ) return ga - gb;

					const ra = ( !! va.required ) ? 0 : 1;
					const rb = ( !! vb.required ) ? 0 : 1;
					if ( ra !== rb ) return ra - rb;

					return ka.localeCompare ( kb, ['en'], { numeric : true, caseFirst: 'upper' } );
				})
			);

			const desc = [];
			for ( const opt in opts )
			{
				if ( !! opts[opt].nohelp ) continue;
				
				help.options.push (
					( opt.length < 2 ? '-' : '  --' ) + opt
					+ ( opt.length < 2 && !! opts[opt].negatable ? ', -no-' + opt : '' )
					+ ( !! opts[opt].name ? ' <' + opts[opt].name.toUpperCase() + '>' : '' )
					+ ( opt.length > 1 && !! opts[opt].negatable ? ',' : '' )
				);

				desc.push (
					( opts[opt].type.toLowerCase() === 'value' ? ' Value' : '' )
					+ ( opts[opt].coerce ? ' ' + opts[opt].coerce.toUpperCase() : '' )
					+ ( opts[opt].required ? ' (required)' : '' )
					+ ( opts[opt].multiple ? ' (multiple)' : '' )
					+ ( opts[opt].enum ? ' one of: [' + opts[opt].enum.join(', ') + ']' : '' )
					+ ( opts[opt].description ? ' ' + opts[opt].description : '' )
				);

				if ( opt.length > 1 && !! opts[opt].negatable )
				{
					help.options.push ( '    ' + '--no-' + opt );
					desc.push ( '' );
				}
			}

			max = HelpBuilder._max ( help.options );

			for ( let i = 0; i < help.options.length; i++ )
			{
				help.options[i] += 
					HelpBuilder._rpt ( max - help.options[i].length )
					//+ ' '
					+ desc[i]
				;
			}
			help.max.options = max;
		}
		
		// аргументы без сортировки
		const rargs = [], nargs = [];
		schema.args.forEach ( ( arg, ind ) =>
		{
			let name = '<' + arg.name + ( ( ! ind && schema.multipleFirstArg ) ? '...' : '' ) + '>';
			
			( arg.required ? rargs : nargs ).push ( name );
			//rargs.push ( '<' + arg.name + (arg.required? '*':'') + ( ( ! args.length && schema.multipleFirstArg ) ? '...' : '' ) + '>' );
			
			help.args.push (
				'<' + arg.name + '>'
				+ ( ( arg.name.length <= max ) ? ( new Array ( (max - ( arg.name.length + 2 )) + 1 ) ).join(' ') : ' ' )
				//+ ' '
				+ ( arg.coerce ? ' ' + arg.coerce.toUpperCase() : '' )
				+ ( arg.required ? ' (required)' : '' )
				+ ( arg.description ? ' ' + arg.description : '' )
			);
		});
		help.max.args = max;
		
		help.usage += ( help.options.length ? ' [options]' : '' )
				+ ( rargs.length ? ' ' + rargs.join(' '): '' )
				+ ( nargs.length ? ' [' + nargs.join(',') + ']': '' )
			;
		
		if ( schema.wrapper )
		{
			help.usage += ' <COMMAND...>';
		}
		
		return help;
	}
	
	static format ( help, indent, cols )
	{
		const list = [];
		
		indent = HelpBuilder._rpt ( parseInt(indent) );
		cols   = cols || 80;

		if ( Array.isArray ( help ) ) // main help
		{
			list.push ( 'Available commands:' );
			list.push ( ' ' );
			
			if ( list.length )
			{
				help.forEach ( ( item ) => list.push ( indent + item ) );
				list.push ( ' ' );
				list.push ( "Run '<command>' --help for details." );
			}
			else
			{
				list.push ( '<nothing here>...' );
				list.push ( ' ' );
			}
			
			return list;
		}
		
		list.push ( help.head );
		
		if ( !! help.help )
		{
			list.push ( help.help );
		}
		list.push ( ' ' );
		
		if ( !! help.usage )
		{
			list.push ( 'Usage:' );
			list.push ( indent + help.usage );
			list.push ( ' ' );
		}
		
		const crop = ( item, max ) => 
		{
			if ( (indent + item).length < cols )
			{
				return list.push ( indent + item );
			}

			let ind = indent;
			list.push ( (ind + item).slice ( 0, cols-1 ) );

			while ( item.length > 0 )
			{
				item = item.slice ( cols - 1 - ind.length );
				ind = indent + ( new Array ( max + 2 ) ).join(' ');

				if ( (ind + item).slice ( 0, cols - 1 ).trim().length )
				{
					list.push ( (ind + item).slice ( 0, cols - 1 ) );
				}
			}	
		};
		
		if ( !! help.options && help.options.length )
		{
			list.push ( 'Options:' );
			help.options.forEach ( ( item ) => crop ( item, help.max.options ) );
			list.push ( ' ' );
		}
		
		if ( !! help.args && help.args.length )
		{
			list.push ( 'Arguments:' );
			//help.args.forEach ( ( item ) => list.push ( indent + item ) );
			help.args.forEach ( ( item ) => crop ( item, help.max.args ) );
			list.push ( ' ' );
		}

		if ( !! help.examples && help.examples.length )
		{
			list.push ( 'Example' + (help.examples.length > 1 ? 's':'') + ':' );
			help.examples.forEach ( ( item ) => list.push ( indent + item ) );
			//list.push ( ' ' );
		}

		return list;
	}
	
	static find ( prefix )
	{
		if ( ! prefix.length  )
		{
			return [];
		}
		
		const { command, rest, search } = HelpBuilder._defineParts ( prefix );
		
		const redirect = ( command === '<>' );
		
		const exists = Registry.has.command ( command );
		
		const extended = exists
			? HelpBuilder._extendedFind ( command, rest, search )
			: ( redirect
				? HelpBuilder._extendedRedirects ( command, rest, search )
				: Registry.list.commands ()
			);

		if ( ! extended.length )
		{
			return [];
		}
		
		const found = HelpBuilder._find ( extended, (exists || redirect) ? search : command );
		
		//if ( redirect && found.length === extended.len )

		if ( found.length === 1 )
		{
			found[0] = rest + found[0];
		}
		else if ( ! found.length && extended.length )
		{
			return ( extended.length === 1 ) ? extended.push('') && extended : extended;
		}
		
		return found;
	}
	
	static _max ( obj, max )
	{
		max = max || 20;
		
		if ( Array.isArray ( obj ) )
		{
			for ( let i = 0; i < obj.length; i++ )
			{
				max = Math.max ( max, obj[i].toString().length );
			}
		}
		else
		{
			for ( let k in obj )
			{
				max = Math.max ( max, k.toString().length );
			}
		}
		
		return max;
	}
	
	static _rpt ( len, sym )
	{
		return ( new Array ( len + 1 ) ).join( sym || ' ' );
	}
	
	static _extendedFind ( command, rest, search )
	{
		const ind2 = rest.trim().lastIndexOf(' ');
		const opt = ~ind2 ? rest.trim().slice ( ind2+1 ).trim().replace(/^-+/g, '') : '';
		
		const schema = Registry.get.schema( command );

		return search.startsWith('-')
			? HelpBuilder._extendOptions ( schema.options )
			: ( ( opt && schema.options[ opt ] && schema.options[ opt ].enum )
				||
				HelpBuilder._extendSuggestions ( schema.suggestions || [] )
			);
	}
	
	static _defineParts ( prefix )
	{
		let len = prefix.length;
		let command = null, restpipe = '';
		
		while ( len-- >= 0 )
		{
			const ch = prefix[len];
			
			// todo: \" & \'
			if ( ch === '"' )
			{
				while ( len-- >= 0 && prefix[len] !== '"' );
				continue;
			}
			if ( ch === "'" )
			{
				while ( len-- >= 0 && prefix[len] !== "'" );
				continue;
			}

			if ( ['<','>'].includes ( ch ) )
			{
				command = '<>';
				break;
			}
			
			if ( ch === '|' )
			{
				let i = len;
				while ( i++ < prefix.length && prefix[i] === " " );
				
				let k = prefix.indexOf ( ' ', i );
				
				command  = prefix.slice ( i, ~k ? k : prefix.length );
				restpipe = prefix.slice ( 0, i );
				break;
			}
		}
		
		if ( command === null )
		{
			command = prefix.split(/\s+|\n/)[0] || '';
		}
		
		if ( Registry.has.command ( command ) )
		{
			restpipe = '';
			
			if ( prefix.endsWith ( command ) )
			{
				prefix += ' ';
			}
		}

		const ind = prefix.lastIndexOf(' ');

		return {
			command : command,
			rest    : restpipe || prefix.slice ( 0, ind+1 ),
			search  : prefix.slice ( ind+1 ).trim()
		};
	}
	
	static _find ( list, prefix )
	{
		const out = [];
		
		for ( let i=0; i < list.length; i++ )
		{
			if ( list[i].toLowerCase().startsWith ( prefix.toLowerCase() ) )
			{
				out.push ( list[i] );
			}
		}

		return out;
	}
	
	static _extendOptions ( options )
	{
		const out = [];
		
		for ( let opt in options )
		{
			out.push ( ( opt.length > 1 ? '--':'-' ) + opt );
			
			if ( options[opt].negatable )
			{
				out.push ( ( opt.length > 1 ? '--no-':'-no-' ) + opt );
			}
		}
		
		return out;
	}
	
	static _extendSuggestions ( suggestions )
	{
		const keywords = Registry.keywords ();

		const extended = suggestions.flatMap ( ( item ) =>
		{
			if ( !! keywords[ item ]  )
			{
				return keywords[ item ]( item );
			}
			return item;
		});
		
		return extended;
	}
	
	//todo:...
	static _extendedRedirects ( command, rest, search )
	{
		const SData = Registry.get.source('Std_Data');
		
		if ( ! SData ) return [];
		
		const redirects = Object.keys ( SData.DIRECTION_MAP );
		const sources   = Object.keys ( SData.SHORTCUT_SOURCE );
		const mimes     = Object.keys ( SData.SHORTCUT_MIME );
		
		if ( ~sources.indexOf ( 'default' ) )
		{
			sources.splice ( sources.indexOf ( 'default' ), 1 );
		}
		if ( ~sources.indexOf ( '*' ) )
		{
			sources.splice ( sources.indexOf ( '*' ), 1 );
		}
		if ( ~mimes.indexOf ( 'default' ) )
		{
			mimes.splice ( mimes.indexOf ( 'default' ), 1 );
		}
		
		const trest   = rest.trim();
		let tsearch = search.trim();
		
		let isFirst = false;
		let first   = '';
		let words   = 0;
		
		for ( const redirect of redirects )
		{			
			if ( redirect === tsearch[ tsearch.length - redirect.length ] )
			{
				return sources.concat(mimes);
			}
			if ( tsearch.startsWith ( redirect ) )
			{
				tsearch = tsearch.slice ( redirect.length );
				isFirst = true;
			}
		}
		
		for ( const redirect of redirects )
		{
			if ( redirect === trest[ trest.length - redirect.length ] )
			{
				isFirst = true;
			}
		}
		
		for ( const redirect of redirects )
		{
			const ind = trest.indexOf ( redirect );
			if ( ! ~ind ) continue;
			
			const arr = trest.slice ( ind + redirect.length ).trim().split(/\s+/).filter((v)=>v);
			
			words = arr.length;
			first = arr[0] || '';

			break;
		}

		if ( words === 0 )
		{
			return sources.concat(mimes);
		}
		
		if ( words === 1 && ( first && ! mimes.includes ( first ) ) )
		{
			return mimes;
		}

		return [];
	}
});