
/**
 * Std_Storage for StdIO Terminal Shell
 * 
 * @author me 2026
 */

Registry.put ( class Std_Storage
{
	static id = 'Std_Storage';
	
	KEY   = SETTINGS.STORAGE_KEY || 'TERMINAL-STDIO';
	
	key   = 'TERMINAL-';
	
	store = window.localStorage;

	callbacks = {};
	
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
		
		this.key += tname;
		
		window.addEventListener (
				'storage',
				( e ) => this.listener ( e ),
				{ signal }
			);
	}
	
	destructor ()
	{
		this.KEY       =
		this.key       =
		this.store     =
		this.callbacks = null;
	}
	
//	storage =
//	{
//		subs   :  ( k, c ) => this._storage.subs   ( k, c ),
//		set    :  ( k, v ) => this._storage.set    ( k, v ),
//		get    :  ( k )    => this._storage.get    ( k ),
//		unsubs :  ( k )    => this._storage.unsubs ( k )
//	};

	subs ( key, callback )
	{
		if ( typeof callback === 'function' )
		{
			this.callbacks[ key ] = callback;
		}
	}

	unsubs ( key )
	{
		delete this.callbacks[ key ];
	}

	get ( key )
	{
		if ( ! this.callbacks[ key ] )
		{
			return null;
		}

		const json = this.store.getItem ( this.KEY );

		if ( ! json )
		{
			return null;
		}

		const data = this.parse ( json );

		return ( data[ this.key ] && data[ this.key ][ key ] ) || null;
	}

	set ( key, val )
	{
		if ( ! this.callbacks[ key ] )
		{
			return;
		}

		let json = this.store.getItem ( this.KEY );

		if ( ! json )
		{
			json = '{}';
		}

		const data = this.parse ( json );

		if ( ! data[ this.key ] )
		{
			data[ this.key ] = {};
		}

		data[ this.key ][ key ] = val;

		this.store.setItem ( this.KEY, JSON.stringify( data ) );
	}

	listener ( e )
	{
		if ( e.key !== this.KEY )
		{
			return;
		}

		const oval = this.parse ( e.oldValue );
		const nval = this.parse ( e.newValue );

		if ( ! nval[ this.key ] )
		{
			return;
		}

		for ( let key in this.callbacks )
		{
			if (
				!! nval[ this.key ][ key ]
				&& 
				JSON.stringify ( nval[ this.key ][ key ] )
					!==
				JSON.stringify ( oval[ this.key ][ key ] )
			) {
				this.callbacks [ key ] (
					oval[ this.key ][ key ],
					nval[ this.key ][ key ]
				);
			}
		}
	}

	parse ( json )
	{
		let data;

		try { data = JSON.parse( json );}
		catch(e) { data = {}; }

		return data;
	}
});