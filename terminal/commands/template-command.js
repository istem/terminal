
/**
 * Template for Terminal Commands
 * 
 * @type <Command>
 */

Registry.put ( class Command_<commandName> extends Registry.Command
{
	static schema =
	{
		name          : '<commandName>',
		description   : '',
		help          : '',
		version       : '',
		multipleFirstArg : false,
		unknownOption : 'strict',
		options:  {
			p   : { type: "boolean", name: "-p, -no-p", description: "", negatable: true },
			pp  : { type: "value", name: "--pp",  description: "", required: true, coerce: "Number", multiple: true },
			ppp : { type: "value", name: "--ppp", description: "", pattern: "^[^\\d]+$", enum: ["GET","POST","PUT"] },
		},
		args:     [
			{ name: 'site name', required: true, coerce: 'URL' }
		],
		examples: [
			"<commandName> -o --opt 23 http://www.site.com"
		],
		suggestions: [ 'suggestion-1', 'suggestion-2' ],
		tools : []
	};

	main ()
	{
		//this.bindKeys();
		// do-something

		this.stop ( 'End programm' );
	}
});