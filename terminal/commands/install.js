
/**
 * Install command for Terminal
 * 
 * @type <command>
 */

Registry.put ( class Command_install extends Registry.Command
{
	static schema =
	{
		name : 'install',
		description: 'Install command',
		multipleFirstArg : true,
		options: {
			m : { type: "value", name: "message", description: "On complete message" },
			v : { type: "boolean", name: "verbose", description: "Verbose install output" }
		},
		args: [
			{ name: 'command', required: true }
		],
		suggestions: [
			'@command_available'
		]
	};
	
	main ()
	{
		if ( ! this.cmd.args.length )
		{
			return this.stop ( this.terminal.shell ().join('  ') );
		}
		
		this.terminal.shell ({
			names      : this.cmd.args,
			onload     : ( c, m ) => 
			{
				this.cmd.options.v && this.buffer ( m || `Command '${c}' installed` );
			},
			oncomplete : () =>
			{
				this.cmd.options.m && this.buffer ( this.cmd.options.m );
				this.stop ( new Stderr( 'Ready', 0, 1 ) );
			},
			onerror : ( e ) =>
			{
				this.err ( e );
			}
		});
	}
});