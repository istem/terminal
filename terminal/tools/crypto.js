
/* 
 * Tool Crypto for Terminal Command
 * 
 * @author me 2026
 */

Registry.put ( class Tool_crypto
{	
	static tool = 'crypto';
	
	/**
	 * @var Command
	 */
	parent; 
	
	constructor ( parent )
	{
		this.parent = parent;
		
		this.pairs ();
	}
	
	destructor ()
	{
		this.parent = null;

		this._pairs = null;
	}
	
	ready = false;

	_pairs;
	
	uuid ()
	{
		if (
			typeof crypto !== 'undefined'
			&&
			typeof crypto.randomUUID === 'function'
		) {
			return crypto.randomUUID ();
		}

		const bytes = new Uint8Array ( 16 );
		crypto.getRandomValues ( bytes );

		bytes[6] = ( bytes[6] & 0x0f ) | 0x40;
		bytes[8] = ( bytes[8] & 0x3f ) | 0x80;

		const hex = Array.from ( bytes, b => b.toString ( 16 ).padStart ( 2, '0' ) ).join ( '' );
		
		return `${hex.slice ( 0, 8 )}-${hex.slice ( 8, 12 )}-${hex.slice ( 12, 16 )}-${hex.slice ( 16, 20 )}-${hex.slice ( 20 )}`;
	}
	
	url64 ( bytes )
	{
		let binary = '';
		for ( let i = 0; i < bytes.length; i++ )
		{
			binary += String.fromCharCode ( bytes[i] );
		}
		return btoa ( binary )
			.replace ( /\+/g, '-' )
			.replace ( /\//g, '_' )
			.replace ( /=+$/, '' );
	}
	
	pkey ()
	{
		return this.ready && this._pairs.base64;
	}
	
	async pairs ()
	{
		//todo:
		//const stored = await db.get('auth_keys');
		//if ( stored && stored.privateKey )
		//{
		//	this.pairs = stored;
		//	this.ready = true;
		//	return;
		//}
		
		const pair = await crypto.subtle.generateKey (
			{ name: 'ECDH', namedCurve: 'P-256' },
			false, // for no export / export
			[ 'deriveKey']
		);

		const rawPublic = await crypto.subtle.exportKey ( 'raw', pair.publicKey );
		const base64 = btoa ( String.fromCharCode ( ...new Uint8Array ( rawPublic ) ) );

		//todo:
		// await db.set('auth_keys', { privateKey: pair.privateKey, publicKey: pair.publicKey, base64: pair.base64 });
		
		this._pairs = {
			privateKey: pair.privateKey,
			publicKey : pair.publicKey,
			base64
		};
		
		this.ready = true;
	}

	async secret ( base64 )
	{
		const raw = Uint8Array.from ( atob ( base64 ), ( c ) => c.charCodeAt ( 0 ) );
		const peerPublicKey = await crypto.subtle.importKey (
			'raw',
			raw,
			{ name: 'ECDH', namedCurve: 'P-256' },
			false,
			[]
		);

		return crypto.subtle.deriveKey (
			{ name: 'ECDH', public: peerPublicKey },
			this._pairs.privateKey,
			{ name: 'AES-GCM', length: 256 },
			false,
			[ 'encrypt', 'decrypt' ]
		);
	}
	
	async encrypt ( data, pkey )
	{
		const secret = await this.secret ( pkey );
		
		const iv = crypto.getRandomValues ( new Uint8Array ( 12 ) );
		const encoded = new TextEncoder ().encode ( JSON.stringify ( data ) );

		const ciphertext = await crypto.subtle.encrypt (
			{ name: 'AES-GCM', iv },
			secret,
			encoded
		);

		const combined = new Uint8Array ( iv.length + ciphertext.byteLength );
		combined.set ( iv, 0 );
		combined.set ( new Uint8Array ( ciphertext ), iv.length );

		return btoa ( String.fromCharCode ( ...combined ) );
	}
	
	async decrypt ( data, pkey )
	{
		const secret = await this.secret ( pkey );
		
		const combined = Uint8Array.from ( atob ( data ), ( c ) => c.charCodeAt ( 0 ) );
		const iv = combined.slice ( 0, 12 );
		const ciphertext = combined.slice ( 12 );

		const decrypted = await crypto.subtle.decrypt (
			{ name: 'AES-GCM', iv },
			secret,
			ciphertext
		);

		const json = new TextDecoder ().decode ( decrypted );
		
		return JSON.parse ( json );
	}
	
	async phrase ( passphrase, salt )
	{
		const enc = new TextEncoder ();
		const baseKey = await crypto.subtle.importKey (
			'raw',
			enc.encode ( passphrase ),
			'PBKDF2',
			false,
			[ 'deriveBits' ]
		);

		const bitsBuffer = await crypto.subtle.deriveBits (
			{
				name: 'PBKDF2',
				salt: enc.encode ( salt ),
				iterations : 600000,
				hash: 'SHA-256'
			},
			baseKey,
			256
		);

		const seed = new Uint8Array ( bitsBuffer );

		const { dBytes, xBytes, yBytes } = this.P256 ( seed );

		seed.fill ( 0 );

		const publicJwk =
		{
			kty: 'EC',
			crv: 'P-256',
			x: this.url64 ( xBytes ),
			y: this.url64 ( yBytes ),
			ext: true
		};

		const privateJwk = {
			...publicJwk,
			d: this.url64 ( dBytes )
		};

		dBytes.fill ( 0 );

		const privateKey = await crypto.subtle.importKey (
			'jwk',
			privateJwk,
			{ name: 'ECDH', namedCurve: 'P-256' },
			false, // no export
			[ 'deriveKey' ]
		);

		privateJwk.d = null;

		const publicKey = await crypto.subtle.importKey (
			'jwk',
			publicJwk,
			{ name: 'ECDH', namedCurve: 'P-256' },
			true,
			[]
		);

		const rawPublic = await crypto.subtle.exportKey ( 'raw', publicKey );
		const base64 = btoa ( String.fromCharCode ( ...new Uint8Array ( rawPublic ) ) );

		//todo:
		// await db.set('auth_keys', { privateKey: privateKey, publicKey: publicKey, base64: pair.base64 });
		
		this._pairs = {
			privateKey: privateKey,
			publicKey : publicKey,
			base64
		};
		
		this.ready = true;
	}
	
	P256 ( seed )
	{
		const P = new Uint32Array ([ 0xffffffff, 0xffffffff, 0xffffffff, 0x00000000, 0x00000000, 0x00000000, 0x00000001, 0xffffffff ]);
		const N = new Uint32Array ([ 0xfc632551, 0xf3b9cac2, 0xa7179e84, 0xbce6faad, 0xffffffff, 0xffffffff, 0x00000000, 0xffffffff ]);
		const Gx = new Uint32Array ([ 0xd898c296, 0xf4a13945, 0x2deb33a0, 0x77037d81, 0x63a440f2, 0xf8bce6e5, 0xe12c4247, 0x6b17d1f2 ]);
		const Gy = new Uint32Array ([ 0x37bf51f5, 0xcbb64068, 0x6b315ece, 0x2bce3357, 0x7c0f9e16, 0x8ee7eb4a, 0xfe1a7f9b, 0x4fe342e2 ]);
		const ONE = new Uint32Array ([ 1, 0, 0, 0, 0, 0, 0, 0 ]);
		const THREE = new Uint32Array ([ 3, 0, 0, 0, 0, 0, 0, 0 ]);

		const bytesToU32 = ( bytes ) =>
		{
			const out = new Uint32Array ( 8 );
			for ( let i = 0; i < 8; i++ ) {
				let j = ( 7 - i ) * 4;
				out[i] = ( ( bytes[j] << 24 ) | ( bytes[j + 1] << 16 ) | ( bytes[j + 2] << 8 ) | bytes[j + 3] ) >>> 0;
			}
			return out;
		};

		const u32ToBytes = ( u ) =>
		{
			const out = new Uint8Array ( 32 );
			for ( let i = 0; i < 8; i++ ) {
				let j = ( 7 - i ) * 4;
				let v = u[i];
				out[j] = ( v >>> 24 ) & 0xff;
				out[j + 1] = ( v >>> 16 ) & 0xff;
				out[j + 2] = ( v >>> 8 ) & 0xff;
				out[j + 3] = v & 0xff;
			}
			return out;
		};

		const cmp = ( a, b ) =>
		{
			for ( let i = 7; i >= 0; i-- )
			{
				if ( a[i] > b[i] ) return 1;
				if ( a[i] < b[i] ) return -1;
			}
			return 0;
		};

		const addRaw = ( a, b, out ) =>
		{
			let carry = 0;
			for ( let i = 0; i < 8; i++ ) {
				let sum = a[i] + b[i] + carry;
				out[i] = sum >>> 0;
				carry = sum > 0xffffffff ? 1 : 0;
			}
			return carry;
		};

		const subRaw = ( a, b, out ) =>
		{
			let borrow = 0;
			for ( let i = 0; i < 8; i++ )
			{
				let diff = a[i] - b[i] - borrow;
				out[i] = diff >>> 0;
				borrow = diff < 0 ? 1 : 0;
			}
			return borrow;
		};

		const modAdd = ( a, b, m ) =>
		{
			const res = new Uint32Array ( 8 );
			if ( addRaw ( a, b, res ) || cmp ( res, m ) >= 0 )
			{
				subRaw ( res, m, res );
			}
			return res;
		};

		const modSub = ( a, b, m ) =>
		{
			const res = new Uint32Array ( 8 );
			if ( subRaw ( a, b, res ) )
			{
				addRaw ( res, m, res );
			}
			return res;
		};

		const modMul = ( a, b, m ) =>
		{
			let res = new Uint32Array ( 8 );
			let cur = new Uint32Array ( a );
			for ( let i = 0; i < 256; i++ )
			{
				if ( ( b[i >>> 5] >>> ( i & 31 ) ) & 1 )
				{
					res = modAdd ( res, cur, m );
				}
				cur = modAdd ( cur, cur, m );
			}
			return res;
		};

		// a^(m-2) mod m (m = P)
		const modInvP = ( a ) =>
		{
			let exp = modSub ( P, new Uint32Array ([ 2, 0, 0, 0, 0, 0, 0, 0 ]), P );
			let res = new Uint32Array ( ONE );
			let cur = new Uint32Array ( a );
			for ( let i = 0; i < 256; i++ )
			{
				if ( ( exp[i >>> 5] >>> ( i & 31 ) ) & 1 )
				{
					res = modMul ( res, cur, P );
				}
				cur = modMul ( cur, cur, P );
			}
			return res;
		};

		const pointAdd = ( p1, p2 ) =>
		{
			if ( !p1 ) return p2;
			if ( !p2 ) return p1;

			const x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1];
			const sameX = cmp ( x1, x2 ) === 0;

			if ( sameX && cmp ( y1, y2 ) !== 0 ) return null;

			let lambda;
			if ( sameX )
			{
				const x1Sq = modMul ( x1, x1, P );
				const num = modSub ( modMul ( THREE, x1Sq, P ), THREE, P );     // 3*x1^2 - 3
				const den = modAdd ( y1, y1, P );                               // 2*y1
				lambda = modMul ( num, modInvP ( den ), P );
			}
			else
			{
				const num2 = modSub ( y2, y1, P );
				const den2 = modSub ( x2, x1, P );
				lambda = modMul ( num2, modInvP ( den2 ), P );
			}

			const x3 = modSub ( modSub ( modMul ( lambda, lambda, P ), x1, P ), x2, P );
			const y3 = modSub ( modMul ( lambda, modSub ( x1, x3, P ), P ), y1, P );

			return [ x3, y3 ];
		};

		let d = bytesToU32 ( seed );
		const nMinus1 = modSub ( N, ONE, N );
		
		while ( cmp( d, nMinus1 ) >= 0 )
		{
			subRaw ( d, nMinus1, d );
		}

		d = modAdd ( d, ONE, N );

		let res = null;
		let cur = [ Gx, Gy ];
		for ( let i = 0; i < 256; i++ )
		{
			if ( ( d[i >>> 5] >>> ( i & 31 ) ) & 1 )
			{
				res = pointAdd ( res, cur );
			}
			cur = pointAdd ( cur, cur );
		}

		const out = {
			dBytes: u32ToBytes ( d ),
			xBytes: u32ToBytes ( res[0] ),
			yBytes: u32ToBytes ( res[1] )
		};

		d.fill ( 0 );

		return out;
	}
});