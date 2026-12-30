
/**
 * Clear for Terminal Commands
 * 
 * @type command
 */

Registry.put ( class Command_clear extends Registry.Command
{
	static schema =
	{
		name : 'clear',
		description: 'Clear output',
		unknownOption : 'strict',
		options: {},
		args: []
	};

	main ()
	{
		this.terminal.clear();

		this.stop ( null );
	}
});