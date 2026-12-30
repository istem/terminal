
/**
 * Help command for Terminal Commands
 * 
 * @type <command>
 */

Registry.put ( class Command_help extends Registry.Command
{
	static schema =
	{
		name          : 'help',
		description   : 'information about command(s)',
		multipleFirstArg : true,
		options: {},
		args: [
			{ name: 'commands', description: 'list of commands for output help info' }
		],
		suggestions: [
			'@command_list'
		]
	};
	
	main ()
	{
		const indent = this.terminal.grid.tabSize || 4;
		
		//this.buffer ( '\x1B[7m ' + this.terminal.name + ' \x1B[27m' + '  ' ); //  - tiny shell in JS
		//this.buffer ( ' ' );
		
		const HelpBuilder = this.terminal.shell ( 'HelpBuilder' );
		
		if ( ! this.cmd.args.length )
		{
			const list = HelpBuilder.all ();
			const help = HelpBuilder.format ( list, indent );
			
			help.forEach ( ( item ) => this.buffer ( item ) );
		}
		else
		{
			this.cmd.args.forEach ( ( command, ind ) => {

				if ( ind > 0 ) this.buffer ( ' ' );

				this.buffer ( this.ansiV( ' Command ' ) );

				const help = HelpBuilder.format (
						HelpBuilder.one ( command ),
						indent,
						this.terminal.grid.cols
					);

				help.forEach ( ( item ) => this.buffer ( ' ' + item ) );
			});
		}
		
		this.stop ('');
	}
});