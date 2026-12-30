
/**
 * Reset for Terminal Commands
 * 
 * @type command
 */

Registry.put ( class Command_reset extends Registry.Command
{
	static schema =
	{
		name : 'reset',
		description: 'Clear output and history',
		unknownOption : 'strict',
		options: {},
		args: []
	};

	main ()
	{
		this.terminal.shell ();

		this.stop ( null );
	}
});