
/**
 * Grep for Terminal Commands
 * 
 * @type <command>
 */

Registry.put ( class Command_grep extends Registry.Command
{
	static schema =
	{
		name          : 'grep',
		description   : 'search for pattern in each input line',
		version       : '1.0',
		multipleFirstArg : true,
		options: {
			e: { type: 'value', name: 'RegExp', description: 'PATTERN', coerce: 'RegExp', required: true },
			A: { type: 'value', name: 'After', description: 'print N lines of leading context', coerce: 'Number' },
			B: { type: 'value', name: 'Before', description: 'print N lines of trailing context', coerce: 'Number' },
			h: { type: 'value', name: 'highlight', description: 'highlighting result (default "v")', enum: ['i','u','v'], negatable: true },
		},
		args: [
			{ name: 'input' }
		]
	};

	lines = [];
	curr  = 0;
	
	main ()
	{
		// do-something
		
		if ( this.cmd.args.length < 2 )
		{
			return this.stop ( new Stderr ( 'Empty buffer', 3) );
		}
		
		const pattern = this.cmd.options.e;

		this.cmd.args.forEach ( ( item, ind ) =>
		{
			
			if ( pattern.test ( item ) )
			{
				let bef, aft, from, to, cnt;
				
				if ( this.cmd.options.B )
				{
					bef = this.cmd.options.B;
					from = ( ind - this.cmd.options.B ) >= 0
						? ( ind - this.cmd.options.B )
						: 0;
					if ( from > this.curr )
					{
						if ( this.lines.length && this.lines[ this.lines.length-1 ] !== '-- ' )
						{
							this.lines.push ('-- ');
						}
						this.cmd.args.slice ( from, ind ).forEach ( v => this.lines.push ( v ) );
					}
					if ( ! this.cmd.options.A )
					{
						this.curr = ind;
					}
				}
				
				if ( this.cmd.options.h === null )
				{
					this.lines.push ( item ); // -no-h
				}
				else if ( ! this.cmd.options.h && ( this.cmd.options.B || this.cmd.options.A ) )
				{
					this.lines.push ( this.ansiV ( item ) );
				}
				else if ( this.cmd.options.h )
				{
					this.lines.push ( this.ansi ( item, this.cmd.options.h ) );
				}
				else
				{
					this.lines.push ( item );
				}
				
				
				if ( this.cmd.options.A )
				{
					this.curr = ( ind + this.cmd.options.A ) >= this.cmd.args.length
						? this.cmd.args.length - 1
						: ( ind + this.cmd.options.A );
				}
			}
			else if ( this.curr && ind <= this.curr )
			{
				this.lines.push ( item );
				if (
					ind === this.curr && ! this.cmd.options.B
					&&
					this.lines.length && this.lines[ this.lines.length-1 ] !== '-- '
				)
				{
					this.lines.push ('-- ');
				}
			}
				
		});

		if ( this.lines.length )
		{
			this.lines.forEach ( (item) => this.buffer ( item ) );
		}
		return this.stop ('');
	}
});