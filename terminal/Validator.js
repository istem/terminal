
/**
 * Validator for Terminal Commands
 * 
 * @author me 2026
 */

Registry.put ( class Validator
{
	static id = 'Validator';

	static validateCommand ( ClassRef )
	{
		if ( typeof ClassRef !== 'function' || ! ClassRef.prototype )
		{
			console.log ( 'ClassRef', ClassRef );
			throw new Stderr ( `Command '${ClassRef.name||'unknown'}' : not a class, see console for details`, 1 );
		}
		
		if ( typeof ClassRef.schema !== 'object' )
		{
			throw new Stderr ( `Command '${ClassRef.name||'unknown'}' : missing static 'schema' param, '${typeof ClassRef.schema}' given`, 1 );
		}
		
		if ( typeof ClassRef.schema.name !== 'string' )
		{
			throw new Stderr ( `Command : missing static string 'name' schema param`, 1 );
		}
		
		const name = ClassRef.schema.name;
		
		if ( Registry.has.command ( name ) )
		{
			throw new Stderr ( `Command '${name}' already installed`, 3 );
		}
		
		if ( typeof Registry.Command !== 'function' )
		{
			throw new Stderr ( `Command '${name}' : base class 'Command' must be loaded first`, 1 );
		}
		
		if ( ! Registry.Command.isPrototypeOf ( ClassRef ) )
		{
			throw new Stderr ( `Command '${name}' : is not instance of 'Command'`, 1 );
		}

		let current = ClassRef, arg = 0;
		while ( typeof current === 'function' && current !== Function.prototype )
		{
			if ( current.length > 0 )
			{
				arg = current.length;
				break;
			}
			current = Object.getPrototypeOf ( current );
		}
		
		if ( arg < Registry.contract.command.constructorArgs )
		{
			throw new Stderr ( `Command '${name}' : constructor required '${Registry.contract.command.constructorArgs}' argument(s), '${ClassRef.length}' given`, 1 );
		}
		
		for ( const [prop, type] of Object.entries ( Registry.contract.command.staticProps ) )
		{
			if ( ! ( prop in ClassRef ) )
			{
				throw new Stderr ( `Command '${name}' : missing static property '${prop}'`, 1 );
			}
			if ( typeof ClassRef[ prop ] !== type )
			{
				throw new Stderr ( `Command '${name}' : property type for '${prop}', should be '${type}', '${typeof ClassRef[ prop ]}' given`, 1 );
			}
		}
		
		for ( const [method, argslen] of Object.entries ( Registry.contract.command.methods ) )
		{
			const fn = ClassRef.prototype[ method ];

			if ( typeof fn !== 'function' )
			{
				throw new Stderr ( `Command '${name}' : missing '${method}()' method`, 1 );
			}
			if ( fn.length < argslen )
			{
				throw new Stderr ( `Command '${name}' : '${method}()' required '${argslen}' argument(s), '${fn.length}' given`, 1 );
			}
		}
		
		return ClassRef;
	}
	
	static prepareSchema ( schema )
	{
		if ( ! schema.name )
		{
			throw new Stderr ( `Schema name required`, 1 );
		}

		const command = schema.name;
		
		if ( Registry.has.schema ( command ) )
		{
			console.log ( new Stderr ( `Schema [${command}]: already installed, skiped...`, 3 ) );
			return;
		}

		if (
			!! schema.unknownOption
			&&
			! ['strict', 'ignore'].includes ( schema.unknownOption )
		) {
			throw new Stderr ( `Schema [${command}]: 'unknownOption' should be [strict|ignore], current value: ${schema.unknownOption}`, 2 );
		}
		
		let wrapperUnknownOption = 'strict';
		let wrapperMultipleFirstArg = false;
		
		if ( schema.wrapper )
		{
			if (
				!! schema.unknownOption
				&&
				schema.unknownOption !== 'strict'
			) {
				throw new Stderr ( `Schema [${command}]: For wrapper scheme 'unknownOption' should be 'strict', current value: ${schema.unknownOption}`, 2 );
			}
		
			if ( !! schema.multipleFirstArg )
			{
				throw new Stderr ( `Schema [${command}]: For wrapper scheme 'multipleFirstArg' should be bool(false)`, 2 );
			}
		}
		
		let allowCombined = true;
		
		if ( schema.hasOwnProperty( 'allowCombined' ) )
		{
			allowCombined = schema.allowCombined;
		}
		
		for ( const [ name, spec ] of Object.entries ( schema.options || {} ) )
		{
			if ( ! /^[a-zA-Z0-9][\w-]*$/.test ( name ) )
			{
				throw new Stderr ( `Schema [${command}]: Invalid option name: '${name}'`, 2 );
			}
			
			const type = spec.type || 'boolean';

			if ( ! [ 'boolean', 'value' ].includes ( type ) )
			{
				throw new Stderr ( `Schema [${command}]: Option '${name}': unknown type '${type}'`, 2 );
			}
			
			if ( type === 'boolean' && !! spec.required )
			{
				throw new Stderr ( `Schema [${command}]: Boolean option '${name}' can't be required`, 2 );
			}

			if (
				!! spec.enum
				&&
				(
					! Array.isArray ( spec.enum )
					||
					! spec.enum.length
				)
			) {
				throw new Stderr ( `Schema [${command}]: Option '${name}': enum requires non-empty enum list`, 2 );
			}
			
			if (
				!! spec.coerce
				&&
				! Registry.coerces.hasOwnProperty( spec.coerce )
			) {
				throw new Stderr ( `Schema [${command}]: Option '${name}': unknown coerce '${spec.coerce}'`, 2 );
			}
			
			if (
				!! spec.pattern
				&&
				typeof spec.pattern === 'object'
			) {
				spec.pattern = spec.pattern.toString ();
			}
		}
		
		const args = schema.args || [];

		let seenMultiple  = false;
		let startRequired = false;

		args.forEach ( ( p, idx ) =>
		{
			if ( ! p.name )
			{
				throw new Stderr ( `Schema [${command}]: Argument name required at [${idx}]`, 2 );
			}
			
			if ( schema.wrapper && ! p.required && ! ( p.coerce || p.pattern ) )
			{
				throw new Stderr ( `Schema [${command}]: For wrapper scheme non required arguments must have 'pattern' or 'coerce'', missing in '${p.name}'`, 2 );
			}
			
			if ( seenMultiple )
			{
				throw new Stderr ( `Schema [${command}]: Multiple arguments at [${p.name}] with enabled 'multipleFirstArg' option`, 2 );
			}
			
			if ( !! schema.multipleFirstArg )
			{
				seenMultiple = true;
			}
		
			// if required after not required = error (required args first)
			// required may be multiple
			if ( !! p.required )
			{
				if ( ! startRequired && idx > 0 )
				{
					throw new Stderr ( `Schema [${command}]: Required argument found at [${p.name}] after non required arguments`, 2 );
				}
				startRequired = true;
			}
			else if ( startRequired )
			{
				startRequired = false;
			}
			
			if (
				!! p.coerce
				&&
				! Registry.coerces.hasOwnProperty( p.coerce )
			) {
				throw new Stderr ( `Schema [${command}]: Argument '${p.name}': unknown coerce '${p.coerce}'`, 2 );
			}
			
			if (
				!! p.pattern
				&&
				typeof p.pattern === 'object'
			) {
				p.pattern = p.pattern.toString ();
			}
		});
		
		const prepared = ( typeof structuredClone === 'function' )
				? structuredClone ( schema )
				: JSON.parse ( JSON.stringify ( schema ) )
			;
		prepared.allowCombined = allowCombined;
		
		if ( schema.wrapper )
		{
			prepared.unknownOption = wrapperUnknownOption;
			prepared.multipleFirstArg = wrapperMultipleFirstArg;
		}
		
		if ( ! prepared.options )
		{
			prepared.options = {};
		}
		
		if ( ! prepared.args )
		{
			prepared.args = [];
		}
		
		// add help options
		if ( ! prepared.options.help )
		{
			prepared.options.help = { type: 'boolean', description: 'This help', nohelp: true };
		}
		
		return prepared;
	}
	
	static validateTool ( ToolRef )
	{
		if ( typeof ToolRef !== 'function' || ! ToolRef.prototype )
		{
			console.log ( 'ToolRef', ToolRef );
			throw new Stderr ( `tool '${ToolRef.name||'unknown'}' : not a class, see console for details`, 1 );
		}
		
		if ( typeof ToolRef.tool !== 'string' )
		{
			throw new Stderr ( `tool '${ToolRef.name||'unknown'}': missing static string 'tool' param`, 1 );
		}

		const tool = ToolRef.tool;
		
		if ( Registry.has.tool ( tool ) )
		{
			return;
		}
		
		for ( const [prop, type] of Object.entries ( Registry.contract.tool.staticProps ) )
		{
			if ( ! ( prop in ToolRef ) )
			{
				throw new Stderr ( `tool '${tool}' : missing static property '${prop}'`, 1 );
			}
			if ( typeof ToolRef[ prop ] !== type )
			{
				throw new Stderr ( `tool '${tool}' : property type for '${prop}', should be '${type}', '${typeof ToolRef[ prop ]}' given`, 1 );
			}
		}
		
		if ( ToolRef.length < Registry.contract.tool.constructorArgs )
		{
			throw new Stderr ( `tool '${tool}' : constructor required '${Registry.contract.tool.constructorArgs}' argument(s), '${ToolRef.length}' given`, 1 );
		}
		
		for ( const [method, argslen] of Object.entries ( Registry.contract.tool.methods ) )
		{
			const fn = ToolRef.prototype[ method ];

			if ( typeof fn !== 'function' )
			{
				throw new Stderr ( `tool '${tool}' : missing '${method}()' method`, 1 );
			}
			if ( fn.length < argslen )
			{
				throw new Stderr ( `tool '${tool}' : '${method}()' required '${argslen}' argument(s), '${fn.length}' given`, 1 );
			}
		}
		
		return ToolRef;
	}
	
	static validate ( command, args )
	{
		if ( ! Registry.has.schema ( command ) )
		{
			return args;
		}
		
		const schema = Registry.get.schema ( command );
		const nargs = {};
		
		if (
			args.hasOwnProperty( 'help' )
			&&
			!! ( schema.options || {} ).help
			&&
			!! ( schema.options || {} ).help.nohelp
		) {
			// --help
			nargs.help = true;
			nargs._ = [];
			return nargs;
		}
		
		const emptyArgs = ! Object.keys ( args ).length;
		let coerceVal;
		
		for ( const [ name, spec ] of Object.entries ( schema.options || {} ) )
		{
			if ( ! args.hasOwnProperty( name ) )
			{
				if ( !! spec.required )
				{
					if ( emptyArgs )
					{
						throw new Stderr ( `${command}: missing operand(s), try '${command} --help' for more information`, 1 );
					}
					throw new Stderr ( `${command}: option '${name}' is required`, 1 );
				}
				continue;
			}
			
			if (
				spec.type === 'value'
				&&
				args[ name ] !== null
				&&
				! args[ name ].length
			) {
				throw new Stderr ( `${command}: option '${name}' requires a value(s)`, 1 );
			}
			
			if ( 
				spec.hasOwnProperty ( 'multiple' )
				&&
				! spec.multiple
				&&
				Array.isArray( args[ name ] )
			) {
				throw new Stderr ( `${command}: option '${name}' can't have multiple values`, 1 );
			}
			
			if ( 
				spec.hasOwnProperty ( 'multiple' )
				&&
				!! spec.multiple
				&&
				!! spec.coerce
				&&
				spec.coerce === 'Number'
				&&
				!! args[ name ] && !! args[ name ].length
			) {
				const rval = Array.isArray( args[ name ] ) ? args[ name ] : [ args[ name ] ];
				const newval = [];

				rval.forEach ( ( val ) =>
				{
					const parts = val.split(',');
					parts.forEach ( ( part ) =>
					{
						let range = null, ind;
						if ( part.includes('..') )
						{	// 33..1..-2
							range = part.split('..');
						}
						else if (
							part.startsWith('-') && (ind=part.indexOf('-', 1)) > 1
							||
							! part.startsWith('-') && (ind=part.indexOf('-', 0)) > 0
						) {
							// -1-34-.2
							range = [ part.slice(0, ind), ...part.slice ( ind+1 ).split('-') ];
						}

						if (
							range
							&&
							(
								! ( range.length === 2 || range.length === 3 )
								||
								(
									typeof range[2] !== 'undefined'
									&& 
									! parseFloat(range[2])||0
								)
							)
						) {
							throw new Stderr ( `${command}: option '${name}' invalid range value`, 1 );
						}

						if ( range )
						{
							let bg = parseFloat(range[0]);
							let en = parseFloat(range[1]);
							let st = Math.abs( parseFloat(range[2]||0) || 1 );
							
							st *= ( parseFloat(range[0]) > parseFloat(range[1]) ? -1 : 1 );
							
							if ( st > 0 )
							{
								for ( let i = bg; i <= en; i += st ) newval.push ( i );
							}
							else
							{
								for ( let i = bg; i >= en; i += st ) newval.push ( i );
							}
						}
						else
						{
							newval.push ( part );
						}
					});
				});

				if ( newval.length )
				{
					args[ name ] = newval;
				}
			}
			
			if (
				!! spec.enum
				&&
				! spec.enum.includes( args[ name ] )
				&&
				! ( !! spec.negatable && args[ name ] === null )
			) {
				throw new Stderr ( `${command}: option '${name}' expected one of [${spec.enum.join(', ')}], got '${args[ name ]}'`, 1 );
			}

			const vals = Array.isArray( args[ name ] ) ? args[ name ] : [ args[ name ] ];

			if ( !! spec.coerce )
			{
				vals.forEach ( ( val, idx ) =>
				{
					coerceVal = Registry.coerces[ spec.coerce ] ( val );
					if ( typeof coerceVal === 'number' && isNaN ( coerceVal ) )
					{
						throw new Stderr ( `${command}: '${val}' is not '${spec.coerce}' in option '${name}'`, 1 ); //  at index [${idx}]
					}
				});
			}
			
			if ( !! spec.pattern )
			{
				const rego = new RegExp ( spec.pattern );
				
				vals.forEach ( ( val, idx ) =>
				{
					if ( ! rego.test ( val ) )
					{
						throw new Stderr ( `${command}: '${val}' is not match '${spec.pattern}' in option '${name}'`, 1 ); //  at index [${idx}]
					}
				});
			}
			
			nargs[ name ] = args[ name ];
			
			delete args[ name ];
		}
		
		const poss = (schema.args || []);
		const noreq = [];

		poss.forEach( ( spec, idx ) =>
		{
			if ( !! spec.required )
			{
				if (
					! args._
					||
					! args._[idx]
					||
					! args._[idx].length
				) {
					throw new Stderr ( `${command}: required argument '${spec.name}' [${idx}], see '--help' for more details`, 1 );
				}

				if ( !! spec.coerce )
				{
					coerceVal = Registry.coerces[ spec.coerce ] ( args._[idx] );
					if ( typeof coerceVal === 'number' && isNaN ( coerceVal ) )
					{
						throw new Stderr ( `${command}: '${args._[idx]}' is not '${spec.coerce}' type in argument '${spec.name}'`, 1 );
					}
				}
//				if (
//					!! spec.coerce
//					&&
//					isNaN ( Registry.coerces[ spec.coerce ] ( args._[idx] ) )
//				) {
//					throw new Stderr ( `${command}: '${args._[idx]}' is not '${spec.coerce}' type in argument '${spec.name}'`, 1 );
//				}
				
				if (
					!! spec.pattern
					&&
					! (new RegExp ( spec.pattern )).test ( args._[idx] )
				) {
					throw new Stderr ( `${command}: '${args._[idx]}' is not match '${spec.pattern}' in argumnent '${spec.name}'`, 1 ); // at index [${idx}]
				}
			}
			else
			{
				noreq.push ([ spec, idx ]);
			}
			// todo: validation not required args - (check all rules args - error if not matches )
		});

		// todo: has multiple or multipleFirstArg
		if (
			poss.length === 1
			&&
			!! poss[0].coerce
			&&
			!! args._
			&&
			args._.length
		) {
			args._.forEach ( ( val, idx ) =>
			{
				coerceVal = Registry.coerces[ poss[0].coerce ] ( val );
				if ( typeof coerceVal === 'number' && isNaN ( coerceVal ) )
				{
					throw new Stderr ( `${command}: failed convert value '${val}' to '${poss[0].coerce}' type in argument '${poss[0].name}'`, 1 ); //  at [${idx}]
				}
			});
		}
		
		if (
			poss.length === 1
			&&
			!! poss[0].pattern
			&&
			!! args._
			&&
			args._.length
		) {
			const regp = (new RegExp ( poss[0].pattern ));
			
			args._.forEach ( ( val, idx ) =>
			{
				if ( ! regp.test ( val ) )
				{
					throw new Stderr ( `${command}: '${val}' is not match '${poss[0].pattern}' in argument '${poss[0].name}'`, 1 ); // at [${idx}]
				}
			});
		}
		
		if ( noreq.length )
		{
			const exPos = [];
			noreq.forEach( ( [spec, idx] ) =>
			{
// todo: fuuuuuuck...
//				if ( !! spec.required ||  ( ! spec.coerce && ! spec.pattern ) ) return;
//
//				args._.forEach ( ( val, i ) =>
//				{
//					if ( exPos.includes ( i ) ) return;
//
//					if (
//						!! spec.coerce
//						&&
//						( ! spec.pattern || ( spec.pattern && (new RegExp ( spec.pattern )).test ( val ) ) )
//						&&
//						!! Registry.coerces[ spec.coerce ] ( val )
//					) {
//						args._[i] = Registry.coerces[ spec.coerce ] ( args._[i] );
//						exPos.push ( i );
//					}
//				});
			});
		}
		
		if ( !! args._ )
		{
			nargs._ = args._;

			delete args._;
		}
		
		// unknownOptions : strict | ignore
		if (
			( schema.unknownOption || 'strict' ) === 'strict'
			&&
			Object.keys ( args ).length
		) {
			throw new Stderr ( `${command}: unknown option(s) [${Object.keys(args).join(',')}], try '${command} --help' for details...`, 1 );
		}
		
		return nargs;
	}
	
	static normalize ( command, args )
	{
		if ( ! Registry.has.schema ( command ) )
		{
			return args;
		}
		
		const schema = Registry.get.schema ( command );
		
		
		for ( const [ name, spec ] of Object.entries ( schema.options || {} ) )
		{
			if ( ! args.hasOwnProperty( name ) )
			{
				continue;
			}
			
			if (
				!! spec.multiple
				&&
				! Array.isArray( args[ name ] )
			) {
				args[ name ] = [ args[ name ] ];
			}
			
			if (
				spec.type === 'boolean'
			) {
				// if isset - then true
				if ( Array.isArray( args[ name ] ) )
				{
					args[ name ].forEach ( ( val, idx ) =>
					{
						if ( args[ name ][idx] !== false )
						{
							args[ name ][idx] = true;
						}
					});
				}
				else
				{
					if ( args[ name ] !== false )
					{
						args[ name ] = true;
					}
				}
			}
			
			if ( !! spec.coerce )
			{
				if ( Array.isArray( args[ name ] ) )
				{
					const vals = args[ name ];
					vals.forEach ( ( val, idx ) =>
					{
						vals[idx] = Registry.coerces[ spec.coerce ] ( val );
					});
					
					args[name] = vals;
				}
				else
				{
					args[name] = Registry.coerces[ spec.coerce ] ( args[ name ] );
				}
			}
		};
		
		const poss = (schema.args || []);

		if (
			poss.length === 1
			&&
			!! poss[0].coerce
			&&
			!! args._
			&&
			args._.length
		) {
			args._.forEach ( ( val, idx ) =>
			{
				args._[idx] = Registry.coerces[ poss[0].coerce ] ( val );
			});
		}
		else
		{
			poss.forEach( ( spec, idx ) =>
			{
				if (
					!! spec.required
					&&
					!! spec.coerce
					&&
					args._.hasOwnProperty ( idx )
				) {
					args._[idx] = Registry.coerces[ spec.coerce ] ( args._[idx] );
				}
			});
			
			const exPos = [];
			poss.forEach( ( spec, idx ) =>
			{
				if ( !! spec.required ||  ( ! spec.coerce && ! spec.pattern ) ) return;

				args._.forEach ( ( val, i ) =>
				{
					if ( exPos.includes ( i ) ) return;

					if (
						!! spec.coerce
						&&
						( ! spec.pattern || ( spec.pattern && (new RegExp ( spec.pattern )).test ( val ) ) )
						//&&
						//! isNaN ( Registry.coerces[ spec.coerce ] ( val ) )
					) {
				
						let coerceVal = Registry.coerces[ spec.coerce ] ( val );
						if ( ! ( typeof coerceVal === 'number' && isNaN ( coerceVal ) ) )
						{
							args._[i] = Registry.coerces[ spec.coerce ] ( args._[i] );
							exPos.push ( i );
						}
					}
				});
			});
		}
	}
});