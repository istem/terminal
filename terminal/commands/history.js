
/**
 * History for Terminal Commands
 * 
 * @type command
 */

Registry.put ( class Command_history extends Registry.Command
{
	static schema =
	{
		name          : 'history',
		description   : 'History of entered commands',
		version       : '1.0',
		unknownOption : 'strict',
		allowCombined : false,
		options:
		{
			c: { type: 'boolean', name: 'clear', description: 'clear history list' },
			d: { type: 'value', name: 'delete', description: 'offset', coerce: 'Number', multiple: true },
			n: { type: 'value', name: 'count', description: '', coerce: 'Number', multiple: false }
		},
		args: [],
		examples: [
			'history -c',
			'history -d 3',
			'history -d 3,6,10',
			'history -d 3..12',
			'history -d 3 -n 10',
		]
	};

	main ()
	{
		const history = this.terminal.shell ();

		if ( !! this.cmd.options.c )
		{
			this.terminal.shell(0);
			this.buffer ( new Stderr( 'Cleared', 0, 1 ) );
		}
		else if ( !! this.cmd.options.d )
		{
			let count = this.cmd.options.n || 1;
			
			if ( this.cmd.options.d.length > 1 && this.cmd.options.n )
			{
				this.buff ( new Stderr( `Count 'n' will be ignored when option 'd' has multiple values`, 2 ) );
				count = 0;
			}
			
			const dels = this.cmd.options.d;

			if ( count )
			{
				if ( dels[0] + count > history.length )
				{
					return this.err ( new Stderr ( 'Count out of range', 1 ) );
				}
				
				for ( let i = dels[0]+1; i < ( dels[0] + count); i++ )
				{
					dels.push ( i );
				}
			}

			dels.sort ( ( a, b ) => b - a );
			
			for ( let i = 0; i < dels.length; i++ )
			{
				if ( dels[i] < 1 || dels[i] > history.length )
				{
					return this.err ( new Stderr ( 'Offset out of range', 1 ) );
				}
				this.terminal.shell ( dels[i] );
			}

			this.buffer ( new Stderr ( 'Deleted', 0, dels.length ) );
		}
		else
		{
			const maxlen = (history.length).toString().length;
			
			history.map( (v, i) =>
			{
				const num = (i+1).toString ();
				const indent = ( new Array ( (maxlen - num.length) + 3 ) ).join(' ');
				
				this.buffer ( " " + (i+1).toString () + indent + v.replace(/\n/g, " ") );
			})
		}
		
		this.stop ();
	}
});