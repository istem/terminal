
/**
 * StdIO for Terminal Shell
 * 
 * @author me 2026
 */

Registry.put ( class StdIO
{
	static id = 'StdIO';
	
	storage;	
	screen;
	data;
	audio;
	
	constructor ( tname, signal )
	{
		if ( signal )
		{
			if ( signal.aborted )
			{
				return this.destructor();
			}
			
			signal.addEventListener (
				'abort',
				( e ) => this.destructor ( e || signal.reason ),
				{ once   : true }
			);
		}

		Registry.load.io ({
			names      : ['Storage', 'Screen', 'Audio', 'Data'],
			signal     : signal,
			onload     : ( name, Ref ) => ( this[ name.toLowerCase() ] = new Ref ( tname, signal ) ),
			onerror    : ( e ) => console.log ( e.toString() ),
			oncomplete : () => this.ready ()
		});
		
		
	}
	
	ready ()
	{
		this.screen.set( this.onreadyParams.screen );
		this.onreadyParams.storage ( this.storage );

		this.onreadyParams.complete ();		
		this.onready ( null );
	}
	
	onreadyParams;

	onready ( params )
	{
		this.onreadyParams = params;
	}
	
	destructor ( e )
	{
		this.storage =
		this.screen  = 
		this.audio   = 
		this.data    = null;
	}
});