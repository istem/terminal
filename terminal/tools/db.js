
/* 
 * Indexed DB driver Tool
 * 
 * @author me 2026
 */

Registry.put ( class Tool_db
{
	static tool = 'db';
	
	/**
	 * @var Command
	 */
	parent; 
	
	static DSN = {
		_DB     : 'indexed-db',
		DEFAULT : 'default-store'
	};
	
	static db = null;
	static dbStarted = false;

	constructor ( parent )
	{
		this.parent = parent;
		
		this.parent.DB = this;
	}
	
	destructor ()
	{
		if ( Tool_db.db )
		{
			Tool_db.db.close ();
		}
		
		this.parent    =
		this.parent.DB = null;
	}

	
	store ( key, store )
	{
		return ( !! store )
			? ( Tool_db.DSN [ key ] = store)
			: Tool_db.DSN [ key || '' ];
	}
	
	async get ( key, store )
	{
		return await this._get ( key, store );
	}
	
	async gets ( keys, store )
	{
		return await this._gets ( keys, store );
	}
	
	async set ( key, val, store )
	{
		return await this._set ( key, val, store );
	}
	
	async del ( keys, store )
	{
		return await this._del ( keys, store );
	}
	
	async keys ( store )
	{
		return await this._keys ( store );
	}
	
	async conds ( cond, autodelete, store )
	{
		return await this._conds ( cond, autodelete, store );
	}
	
	async open ()
	{
		if ( ! Tool_db.db && ! Tool_db.dbStarted )
		{
			Tool_db.dbStarted = true;
			Tool_db.db = await this._open();
		}
	}
	
	_open ()
	{
		if ( Tool_db.db ) return Promise.resolve( Tool_db.db );
		
		return new Promise ( ( resolve, reject ) =>
		{
			const request = indexedDB.open ( Tool_db.DSN._DB, 1 );
			
			request.onupgradeneeded = () => 
			{
				const db = request.result;
				
				for ( let key in Tool_db.DSN )
				{
					if (
						key.substring ( 0, 1 ) !== '_'
						&&
						! db.objectStoreNames.contains ( Tool_db.DSN [ key ] )
					) {
						const store = db.createObjectStore ( Tool_db.DSN [ key ] );
						//db.createObjectStore ( this.DSN.TABLE, { keyPath : 'key_name' } );
						//store.createIndex ( 'index_name', 'key of obejct', { unique : false } );
					}
				}
			};
			
			request.onsuccess = () =>
			{
				const db = request.result;
				
				db.onversionchange = () =>
				{
					db.close ();
					Tool_db.db = null;
				};

				db.onclose = () =>
				{
					Tool_db.db = null;
					Tool_db.dbStarted = false;
				};
				
				resolve ( db );
			};

			request.onerror = () => reject ( request.error );
		});
	}
	
	_get ( key, store )
	{
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, 'readonly' );
			const rq = tx.objectStore ( store ).get ( key );

			rq.onsuccess = () => resolve ( rq.result );
			rq.onerror = () => reject ( rq.error );

		});	
	}
	
	_gets ( keys, store )
	{
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, 'readonly' );
			const st = tx.objectStore ( store );
			
			const rq = keys.map ( ( key ) => ({ key: key, req: st.get(key) }) );

			tx.oncomplete = () =>
			{
				resolve (
					Object.fromEntries (
						rq
							.filter ( ({ req }) => typeof req.result !== 'undefined' )
							.map ( ({ key, req }) => [ key, req.result ] ) 
					)
				);
			};

			tx.onerror = () => reject ( tx.error );
			tx.onabort = () => reject ( tx.error || new Stderr ( 'Transaction Aborted', 3 ) );
		});	
	}
	
	_set ( key, val, store )
	{	
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, 'readwrite' );

			tx.objectStore ( store ).put ( val, key );

			tx.oncomplete = () => resolve ( true );
			tx.onerror = () => reject ( tx.error );
		});
	}
	
	_del ( keys, store )
	{
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		keys  = Array.isArray ( keys ) ? keys : [ keys ];
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, 'readwrite' );		
			const st = tx.objectStore ( store );

			for ( let k of keys )
			{
				st.delete ( k );
			}

			tx.oncomplete = () => resolve ();
			tx.onerror = () => reject ( tx.error );
			tx.onabort = () => reject ( tx.error || new Stderr ( 'Transaction Aborted', 3 ) );
		});
	}
	
	_keys ( store, limit )
	{
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		limit = Number ( limit ) || null;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, 'readonly' );

			const rq = tx.objectStore ( store ).getAllKeys( null, limit );

			rq.onsuccess = () => resolve ( rq.result );
			rq.onerror = () => reject ( rq.error );
		});	
	}
	
	_conds ( cond, autodelete, store )
	{
		if ( ! Tool_db.db ) return Promise.reject ( 'no db instance' );
		
		store = store || Tool_db.DSN.DEFAULT;
		autodelete = autodelete || false;
		
		return new Promise ( ( resolve, reject ) =>
		{
			const tx = Tool_db.db.transaction ( store, ( autodelete ? 'readwrite' : 'readonly' ) );
			const st = tx.objectStore ( store );

			const keys = [];
			
			const rq = st.openCursor();
			
			rq.onsuccess = ( e ) =>
			{
				const cursor = e.target.result;

				if ( ! cursor )
				{
					return;
				}
				
				if ( cond ( cursor.value ) )
				{
					keys.push ( cursor.key );

					if ( autodelete )
					{
						cursor.delete();
					}
				}
				cursor.continue();
			};
			
			tx.oncomplete = () => resolve ( keys );
			tx.onerror = () => reject ( tx.error );
			tx.onabort = () => reject ( tx.error || new Stderr ( 'Transaction Aborted', 3 ) );
		});	
	}
});
