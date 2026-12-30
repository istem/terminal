
/**
 * Echo for Terminal Commands
 * 
 * @type <Template>
 */

Registry.put ( class Command_echo extends Registry.Command
{
	static schema =
	{
		name          : 'echo',
		description   : 'Just output buffer',
		multipleFirstArg : true,
		options:  {
			//p   : { type: "boolean", name: "-p, -no-p", description: "", negatable: true },
		},
		args:     [
			{ name: 'input' }
		]
	};

	main ()
	{
		this.cmd.args.forEach ( ( item ) =>
		{
			this.buffer ( item );
		})

		this.stop ();
	}
});