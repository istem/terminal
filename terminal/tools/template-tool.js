
/**
 * Tool for Terminal Commands
 * 
 * @type <Tool>
 */

Registry.put ( class Tool_<toolName>
{
	static tool = '<toolName>';
	
	/**
	 * @var Registry.Command
	 */
	parent; 
	
	constructor ( parent )
	{
		this.parent = parent;
	}
	
	destructor ()
	{
		this.parent   = null;
		// destroy opened resources
	}
	
	/* ...code... */
});