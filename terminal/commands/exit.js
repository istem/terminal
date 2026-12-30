
/**
 * Exit from Terminal
 * 
 * @type command
 */

Registry.put ( class Command_exit extends Registry.Command
{
	static schema =
	{
		name : 'exit',
		description: 'Exit from Terminal',
		unknownOption : 'strict',
		options: {},
		args: [],
		tools: [ 'input' ]
	};

	listener ( e )
	{
		const ekey = e.key.toLowerCase();

		this.tool.input.end ( '' );
		
		switch ( ekey )
		{
			case 'н':
			case 'y':
					this.terminal.shell();
				break;
			default:
		}

		this.stop ();
	}

	main ()
	{
		this.bindKeys();
		
		this.tool.input.start ( () => 0, 'Exit now? ( y / n )' );
		this.tool.input.nope ();
	}
});