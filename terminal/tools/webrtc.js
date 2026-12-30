
/* 
 * Tool WebRTC for Terminal Command
 * 
 * @author me 2026
 */

Registry.put ( class Tool_webrtc
{	
	static tool = 'webrtc';
	
	/**
	 * @var Command
	 */
	parent; 
	
	constructor ( parent )
	{
		this.parent = parent;
		
		this.crypto = this.parent.tool.crypto;
		
		if ( ! this.crypto )
		{
			throw new Stderr ( `Crypto undefined, set tool 'crypto' first`, 3 );
		}

		if ( ! Tool_webrtc.uuid )
		{
			Tool_webrtc.uuid = this.crypto.uuid ();
		}
	}

	destructor ()
	{
		this.parent = null;
		
		this.ac.abort();
		
		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			this.peers.delete ( uuid );
		}

		if ( this.micro )
		{
			this.micro.getTracks().forEach ( ( t ) => t.stop() );
			this.micro = null;
		}
		
		this.crypto = null;
	}

	ready = false;
	
	static uuid;
	static uname;

	crypto;
	micro = null;
	
	callbacks = {};
	
	async init ( onmessage, online, onsystem, ondata )
	{
		if ( ! this.crypto )
		{
			throw new Stderr ( `Crypto undefined, set tool 'crypto' first`, 3 );
		}
		
		this.callbacks = {
			onmessage : onmessage,
			online    : online,
			onsystem  : onsystem,
			ondata    : ondata
		};
		
		this.pinger.init
		(
			Tool_webrtc.WEBRTC_SIGNALING_URL,
			( v ) => this.pong ( v ),
			this.ac.signal
		);
	
		await this.servers ();
		
		this.up ( this );
	}
	
	async retry ()
	{
		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			peer.close ();
			this.peers.delete ( uuid );
		}
		
		Tool_webrtc.STUN_SERVERS_ALL = Tool_webrtc.STUN_SERVERS_ALL.sort (
				() => Math.random() > .5 ? -1 : 1
			);
		Tool_webrtc.TURN_SERVERS_ALL = Tool_webrtc.TURN_SERVERS_ALL.sort (
				() => Math.random() > .5 ? -1 : 1
			);
		
		await this.servers ();

		this.pinger.deflore = -1;
		
		if ( this.pinger.broken > 15 )
		{
			this.pinger.broken  = 0;
			this.pinger.ping ( this.pinger );
		}
	}
	
	async servers ()
	{
		try
		{
			this.callbacks.onsystem ( new Stderr ( `Please wait, WebRTC loading...`, 3 ) );

			await this.support ();
			
			const st = Tool_webrtc.STUN_SERVERS.length;
			const tr = Tool_webrtc.TURN_SERVERS.length;
			
			if ( ! ( st + tr ) )
			{
				this.callbacks.onsystem ( new Stderr ( `WebRTC locked or not supported :(`, 3 ) );
			}
			else
			{
				this.callbacks.onsystem ( new Stderr ( `OK Ready, ${tr}:${st}`, 0 ) );
			}

			this.ready = !! ( st + tr );
		}
		catch ( e )
		{
			this.callbacks.onsystem ( e );
		}
	}
	
	up ( me )
	{
		if ( me.ac.signal.aborted ) return;
		if (
			! (
				Tool_webrtc.uuid
				&&
				me.crypto.ready
			)
		) {
			return setTimeout ( me.up, 128, me );
		}

		me.pinger.up
		(
			Tool_webrtc.uuid,
			me.crypto.pkey (),
			Tool_webrtc.uname || ''
		);
	}
	
	nname ( name )
	{
		if ( ! name )
		{
			return Tool_webrtc.uname;
		}

		Tool_webrtc.uname = name;
		this.pinger.name = name;
	}
	
	ac = new AbortController ();
	
	peers = new Map();
	
	static STUN_SERVERS = [];
	static TURN_SERVERS = [];
	static ICE_TRANSPORT_POLICY = '';
	
	static STUN_SERVERS_ALL = 
	[
		{ urls: 'stun:stun.sipnet.ru:3478' }
		,{ urls: 'stun:stun.l.google.com:19302' }
		,{ urls: 'stun:stun.ooonet.ru:3478' }
		,{ urls: 'stun:stun1.l.google.com:19302' }
		,{ urls: 'stun:stun.kanet.ru:3478' }
		,{ urls: 'stun:stun.cloudflare.com:3478' }
		,{ urls: 'stun:stun.mozilla.com:3478' }
		,{ urls: 'stun:stun.nextcloud.com:443' }
		// gist.github.com/mondian/,,, public list
	];
	
	static TURN_SERVERS_ALL =
	[
		{
			urls: 'turn:openrelay.metered.ca:443?transport=tcp',
			username : 'openrelayproject',
			credential: 'openrelayproject'
		}
	];
	// just base64 for simple shield antiscan bots
	static WEBRTC_SIGNALING_URL = atob("aHR0cHM6Ly9pc3RlbS5ydS9vcGVuL3dlYnJ0Yy8=");

	pinger =
	{	
		deflore  : -1,
		tmr      : 0,
		callback : null,
		signal   : null,
		uuid     : '',
		pkey     : '',
		url      : '',
		name     : '',
		broken   : 0,
		_data    : {},
		
		init ( url, callback, signal )
		{
			this.callback = callback;
			this.signal   = signal;
			this.url      = url;

			this.ping ( this );
		},
		
		up ( uuid, pkey, name )
		{
			this.uuid = uuid;
			this.pkey = pkey;
			this.name = name;
		},
		
		destroy ()
		{
			clearTimeout ( this.tmr );

			this.callback = null;
			this._data    = null;
		},
		
		data ( key, data )
		{
			if ( ! this._data[ key ] )
			{
				this._data [ key ] = [];
			}
			this._data [ key ].push ( data );
		},
		
		flush ()
		{
			const data = JSON.parse ( JSON.stringify ( this._data ) );

			this._data = {};
			
			return data;
		},
		
		fallback ( data )
		{
			for ( let key in data )
			{
				data[ key ].forEach ( ( v ) => this.data ( key, v ) );
			}
		},
		
		async ping ( me )
		{
			if ( me.signal.aborted ) return me.destroy ();

			const data = me.flush ();
			
			try
			{
				if ( ! ( me.uuid && me.pkey ) )
				{
					throw new Stderr ( `Empty uuid or pkey`, 1 );
				}
				
				const body = {};

				for ( let key in data )
				{
					body[ key ] = data[ key ];
				}
				
				body.kind = 'ping';
				body.name = me.name;
				body.uuid = me.uuid;
				body.pkey = me.pkey;

				const response = await fetch (
					me.url,
					{
						method  : 'POST',
						mode    : 'cors',
						headers : { 'Content-Type': 'application/json' },
						body    : JSON.stringify ( body ),
						signal  : me.signal
					}
				);
			
				if ( ! response.ok )
				{
					throw new Stderr ( `Error ${response.status}`, 1 );
				}

				me.broken = 0;
				me.deflore++;
				me.callback ( await response.json () );
			}
			catch ( e )
			{
				me.fallback ( data );
				if ( ( me.uuid && me.pkey ) && me.broken ++> 15 )
				{
					return me.callback ({ broken : me.broken });
				}
			}
			me.tmr = setTimeout ( me.ping, me.time(), me );
		},

		time ( )
		{
			if ( this.deflore > 256 ) this.deflore = 1;
			if ( this.deflore < 0   ) return 1000;

			return (( this.deflore * 27 ) + 3000) | 0;
		},

		rst ()
		{
			this.deflore = 1;
		}
	};
	
	async deflorate ( users )
	{
		if ( this.pinger.deflore || ! Object.keys ( users ).length ) return;

		for ( let uuid in users )
		{
			if ( this.peers.has ( uuid ) )
			{
				this.peers.get ( uuid ).close();
				this.peers.delete ( uuid );
			}

			const peer = this.newPeer (
							uuid,
							users[uuid].name,
							users[uuid].pkey
						);

			const offer  = await peer.createOffer();

			this.pinger.data (
				'offers',
				[ peer.id, await this.crypto.encrypt ( offer, peer.pkey ) ]
			);
			this.onsystem ( `Connecting to '${users[uuid].name||'void'}', wait...` );
		}
	}
	
	niggers ( data )
	{
		const niggers = {};
		const online = [];
		
		if ( ! data.uuids ) return niggers;

		data.uuids.forEach ( ( user ) =>
		{
			if ( ! ( user.uuid && user.pkey ) ) return;

			(
				user.uuid !== Tool_webrtc.uuid
				&&
				( niggers[ user.uuid ] = user )
			);

			user.connected = ( user.uuid === Tool_webrtc.uuid ) ? 'me' : 'no';

			if ( this.peers.has ( user.uuid ) )
			{
				const peer = this.peers.get ( user.uuid );
				if ( peer.name !== user.name )
				{
					this.onsystem ( `'${peer.name||'void'}' changed name to '${user.name}'` );
					peer.name = user.name;
				}
				if ( peer.pkey !== user.pkey )
				{
					this.onsystem ( `'${peer.name||'void'}' changed cipher` );
					peer.pkey = user.pkey;
				}

				user.connected = ( peer.state() === 'connected' ) ? 'yes' : 'wait';
			}

			online.push ( user );
		});
		
		this.callbacks.online ( online );
		
		return niggers;
	}
	
	async pong ( data )
	{
		if ( !! data.broken )
		{
			this.ondata ( data );
		}
		
		const users = this.niggers ( data );
		
		if ( ! this.ready ) return;

		if ( ! this.pinger.deflore ) return this.deflorate ( users );
		
		const remove = ( uuid ) =>
		{
			if ( this.peers.has ( uuid ) )
			{
				this.peers.get ( uuid ).close();
				this.peers.delete ( uuid );
			}
		};
		
		const create = async ( uuid ) =>
		{
			const peer = this.newPeer (
					users[ uuid ].uuid,
					users[ uuid ].name,
					users[ uuid ].pkey
				);

			const offer  = await peer.createOffer();

			this.pinger.data (
				'offers',
				[ peer.id, await this.crypto.encrypt ( offer, peer.pkey ) ]
			);
		};
		
		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			if ( ! users[uuid] )
			{
				const peer = this.peers.get ( uuid );
				if ( peer.state() !== 'connected' )
				{
					remove ( uuid );
				}
			}
		}
		
		data.retry = data.retry || [];

		data.retry.forEach ( async ( uuid ) =>
		{
			if ( ! users[ uuid ] ) return;

			remove ( uuid );
			create ( uuid );

		});
		
		if ( !! data.offers )
		{
			data.offers.forEach ( async ( itm ) =>
			{
				if ( ! users[ itm[0] ] || data.retry.includes ( itm[0] ) ) return;
				
				remove ( itm[0] );

				const peer = this.newPeer (
							users[ itm[0] ].uuid,
							users[ itm[0] ].name,
							users[ itm[0] ].pkey
						);

				const answer  = await peer.acceptOffer (
						await this.crypto.decrypt ( itm[1], peer.pkey )
					);

				this.pinger.data (
					'answers',
					[ peer.id, await this.crypto.encrypt ( answer, peer.pkey ) ]
				);
			});
		}
		
		if ( !! data.answers )
		{
			data.answers.forEach ( async ( itm ) =>
			{
				if ( ! users[ itm[0] ] || data.retry.includes ( itm[0] ) ) return;
				
				if ( this.peers.has ( itm[0] ) )
				{
					const peer = this.peers.get ( itm[0] );
					
					await peer.acceptAnswer (
							await this.crypto.decrypt ( itm[1], peer.pkey )
						);
				}
				else
				{
					create ( itm[0] );
				}
			});
		}
	}
	
	signal ( data )
	{
		const torem = (data.retry || []).concat ( data.close || [] );
		
		torem.forEach ( ( id ) =>
		{
			if ( this.peers.has ( id ) )
			{
				this.peers.get ( id ).close();
				this.peers.delete ( id );
			}
		});

		if ( !! data.micro && !! this.micro )
		{
			data.micro.forEach ( ( id ) =>
			{
				this.peers.get ( id ).addTrack ( this.micro );
			});
		}
		
		for ( let key in data )
		{	
			data[ key ].forEach ( async ( v ) => 
			{
				if (
					['offers','answers'].includes ( key )
					&&
					this.peers.has ( v[0] )
				) {
					v[1] = await this.crypto.encrypt (
							v[1],
							this.peers.get ( v[0] ).pkey
						);
				}

				this.pinger.data (key, v);
			});
		}
	}
	
	onsystem ( text )
	{
		this.callbacks.onsystem ( { message : text || '' } );
	}

	ondata ( data )
	{
		this.callbacks.ondata ( data );
	}
	
	onchat ( uuid, message )
	{
		const peer = this.peers.get ( uuid );

		message.name = peer.name;
		message.message = message.message || '';
		
		this.callbacks.onmessage ( message ) ;
	}

	send ( message, callback )
	{
		message.id   = this.crypto.uuid ();
		message.time = (new Date()).valueOf();
		message.name = this.name;
		message.type = 'message';
		
		let count = this.peers.size;
		let size  = count;
		let error = 0;

		const fn = ( uuid, id, err ) =>
		{
			if ( err ) error++;

			if ( count --> 1 ) return;
			
			const sended = size - error;
			
			callback ( id, error ? `${sended}/${size}` : null );
		};
		
		if ( ! count )
		{
			this.onsystem ( `No connect to send it` );
			return callback ( 0, 0 );
		}

		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			peer.send ( null, message, fn, message.id );
		}
	}

	async support ()
	{
		Tool_webrtc.STUN_SERVERS = [];

		await this._test (
			Tool_webrtc.STUN_SERVERS_ALL,
			Tool_webrtc.STUN_SERVERS,
			'all'
		);

		Tool_webrtc.TURN_SERVERS = [];
		
		await this._test (
			Tool_webrtc.TURN_SERVERS_ALL,
			Tool_webrtc.TURN_SERVERS,
			'relay'
		);

		Tool_webrtc.ICE_TRANSPORT_POLICY = Tool_webrtc.TURN_SERVERS.length ? 'relay' : 'all';
	}
	
	async _test ( from, to, policy )
	{
		let hasLocal = false;
		let countRemote = 0;

		for ( const server of from )
		{
			if ( this.ac.signal.aborted ) return;

			if ( ! server ) continue;

			try
			{
				const conn = await this._support ( server, policy );

				if ( conn.external || ( ! conn.external && ! hasLocal ) )
				{
					to.push ( server );
				}
				
				const url = Array.isArray ( server.urls )
						? server.urls[0]
						: server.urls;
				
				if ( conn.external ) 
				{
					this.callbacks.onsystem ( new Stderr ( `Server '${url}' available for remote`, 3 ) );
					if ( countRemote++ > 0 ) return;
				}
				else if ( ! hasLocal )
				{
					this.callbacks.onsystem ( new Stderr ( `Server '${url}' only for local`, 3 ) );
					hasLocal = true;
				}
			}
			catch ( e ) { }
		}
	}
	
	async _support ( server, policy )
	{
		const config = {
			iceServers : [ server ],
			iceTransportPolicy : policy
		};

		let pc, dc;
		try
		{
			pc = new RTCPeerConnection ( config );
		}
		catch ( e )
		{
			throw new Stderr ( e.toString(), 1 );
		}

		let hasCandidate = false;
		let hasSrflxOrRelay = false;
		let iceError = null;

		try
		{
			dc = pc.createDataChannel ( 'preflight' );
			
			const offer = await pc.createOffer ();
			await pc.setLocalDescription ( offer );

			await new Promise ( ( resolve ) =>
			{
				if ( pc.iceGatheringState === 'complete' ) return resolve ();

				const timer = setTimeout ( resolve, 1500 );

				pc.onicecandidateerror =  ( e ) =>
				{
					if ( e.errorCode ) iceError = e.errorCode;
				};
				
				pc.onicecandidate = ( e ) =>
				{
					if ( e.candidate && e.candidate.candidate )
					{
						hasCandidate = true;
						const line = e.candidate.candidate;
						if (
							line.includes ( ' typ srflx ' )
							||
							line.includes ( ' typ relay ' )
						) {
							hasSrflxOrRelay = true;
							clearTimeout ( timer );
							resolve ();
						}
					}
				};

				pc.onicegatheringstatechange = () =>
				{
					if ( pc.iceGatheringState === 'complete' )
					{
						clearTimeout ( timer );
						resolve ();
					}
				};
			});

			if ( ! hasCandidate )
			{
				throw new Stderr ( `Network locked to WebRTC connections`, 1 );
			}

			if ( iceError )
			{
				throw new Stderr ( `Error ${iceError}`, 1 );
			}

			return { external : hasSrflxOrRelay };
		}
		finally
		{
			pc.onicecandidate = null;
			pc.onicecandidateerror = null;
			pc.onicegatheringstatechange = null;
			dc.close ();
			pc.close ();
			pc = dc = null;
		}
	}
	
	async voiceon ()
	{
		if ( this.micro ) 
		{
			return this.onsystem ( `Mic already enabled` );
		}
		
		try
		{
			this.micro = await navigator.mediaDevices.getUserMedia (
			{
				audio: {
					echoCancellation: true,
					noiseSuppression: true,
					autoGainControl : true
				},
				video: false
			});
		}
		catch ( e )
		{
			if ( e.name === 'NotFoundError' )
			{
				this.onsystem ( new Stderr ( `Mic not found`, 1 ) );
			}
			else if ( e.name === 'NotAllowedError' )
			{
				this.onsystem ( new Stderr ( `Mic denied`, 1 ) );
			}
			else if ( e.name === 'NotReadableError' )
			{
				this.onsystem ( new Stderr ( `Mic busy now`, 3 ) );
			}
			return;
		}
		
		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			peer.addTrack ( this.micro );
		}
		this.ondata ({ uuid: Tool_webrtc.uuid, kind: 'mic', voice: true });
		this.onsystem ( `Mic is ON` );
	}
	
	voiceoff ()
	{
		if ( this.micro )
		{
			this.micro.getTracks().forEach ( ( t ) => t.stop() );
			this.micro = null;
		}
		
		for ( const [ uuid, peer ] of this.peers.entries() )
		{
			peer.removeTrack ();
		}
		this.ondata ({ uuid: Tool_webrtc.uuid, kind: 'mic', voice: false });
		this.onsystem ( `Mic is OFF` );
	}
	
	voicemute ( mute )
	{
		if ( ! this.micro )
		{
			return this.onsystem ( `Mic is not enabled now` );
		}

		const track = this.micro.getAudioTracks()[0];
		
		track.enabled = ! mute;

		this.ondata ({ uuid: Tool_webrtc.uuid, kind: 'mic', voice: ! mute });
		this.onsystem ( ! mute ? `Mic unmuted, say anything` : `Mic muted` );
	}

	newPeer ( uuid, name, pkey )
	{
		const options =
		{
			ordered    : true,
			negotiated : true,
			id         : 0
		};
		
		const config = {
			iceServers : [],
			iceTransportPolicy : Tool_webrtc.ICE_TRANSPORT_POLICY
		};

		Tool_webrtc.STUN_SERVERS.map ( ( s ) => config.iceServers.push ( s ) );
		Tool_webrtc.TURN_SERVERS.map ( ( t ) => config.iceServers.push ( t ) );
		
		const peer = this.peer ();
		
		this.ac.signal.addEventListener (
				'abort',
				( e ) => peer.close( e ),
				{ once: true, signal: peer.ac.signal }
			);
		
		peer.me = Tool_webrtc.uuid;
		peer.id = uuid;
		peer.name = name;
		peer.pkey = pkey;
		
		peer.init ( config, options );
		
		peer.callbacks (
			( i, v ) => this.onchat ( i, v ),
			( v ) => this.onsystem ( v ),
			( v ) => this.ondata ( v ),
			( v ) => this.signal ( v )
		);
		
		this.peers.set ( uuid, peer );
		
		return peer;
	}

	peer ()
	{
		return new (class webrtc_peer
		{
			id    = '';
			name  = '';
			pkey  = '';
			me    = '';

			ac    = new AbortController ();
			pc    = null;
			dcs   = [];
			tm    = [ 0, 0, 0 ];
			bsize = 16384;

			_callbacks = {
				onchat   : null,
				onsystem : null,
				ondata   : null,
				signal   : null
			};
			
			audio;
			sender;
			
			init ( config, options )
			{
				this.pc = new RTCPeerConnection ( config );
				
				const dc = this.pc.createDataChannel ( 'chat', options );
				this.prepare ( dc );
				this.dcs.push ( dc );
				
				this.ac.signal.addEventListener (
						'abort',
						( e ) => this.onabort ( e ),
						{ once: true }
					);

				const sig = { signal : this.ac.signal };
				
				this.pc.addEventListener ( 'datachannel', ( e ) => this.ondc(e), sig );

				if ( 'connectionstatechange' in this.pc )
				{
					this.pc.addEventListener ( 'connectionstatechange', ( e ) => this.onstate(e), sig );
				}
				else
				{
					this.pc.addEventListener ( 'iceconnectionstatechange', ( e ) => this.onstate(e), sig );
				}

				this.pc.addEventListener ( 'track', ( e ) => this.ontrack(e), sig );
				
				dc.addEventListener ( 'open', ( e ) => this.onopen(e), sig );
			}
			
			callbacks ( onchat, onsystem, ondata, signal )
			{
				this._callbacks.onchat = onchat;
				this._callbacks.onsystem = onsystem;
				this._callbacks.ondata = ondata;
				this._callbacks.signal = signal;
			}
			
			aborted ()
			{
				return ! ( this.ac.signal && ! this.ac.signal.aborted );
			}
			
			close ()
			{
				let i = this.dcs.length;
				while ( i-- )
				{
					if ( this.dcs[i] )
					{
						if ( this.dcs[i].readyState !== 'closed' ) this.dcs[i].close();

						this.dcs[i] = null;
					}
				};
				this.dcs.length = 0;
				
				this.ac.abort();
			}
			
			onabort ( e )
			{
				this.tm.forEach( ( tm ) => clearTimeout  ( tm||-1 ) );

				if ( this.sender )
				{
					this.pc.removeTrack ( this.sender );
					this.sender = null;
				}

				this.cleanAudio ();
				
				this.pc.getSenders().forEach ( ( t ) => t.track && t.track.stop() );

				if ( this.pc.signalingState !== 'closed' ) this.pc.close();
				this.pc = null;
				
				this._callbacks = null;
			}
			
			prepare ( dc )
			{
				dc._app = {
					busy: 0,
					// to send
					queue: [], head: 0, fns: new Map()
					// to receive
					//,data: [],  tail: 0, grb: new Map()
				};
				dc.binaryType = 'arraybuffer';
				dc.bufferedAmountLowThreshold = this.bsize;

				dc.addEventListener ( 'close', ( e ) => this.onclose(e), { signal : this.ac.signal } );
				dc.addEventListener ( 'message', ( e ) => this.onmessage(e), { signal : this.ac.signal } );
			}

			onopen ( e )
			{
				this._callbacks.onsystem ( `Connection to '${this.name||'void'}' opened` );				
				this._callbacks.signal ({ micro : [ this.id ] });
			}
			
			onclose ( e )
			{
				const ind = this.dcs.indexOf ( e.target );

				if ( !~ind ) return;
				
				e.target._app.fns.clear();
				e.target._app = null;

				this.dcs[ ind ] = null;
				this.dcs.splice ( ind, 1 );
			}
			
			ondc ( e )
			{
				this.prepare ( e.channel );
				this.dcs.push ( e.channel );
			}
			
			ontrack ( e )
			{
				if ( e.track.kind !== 'audio' ) return;
				
				if ( ! this.audio )
				{
					this.audio = new Audio();
				}
				
				this.audio.srcObject = e.stream && e.stream[0] || new MediaStream([e.track]);
				
				e.track.enabled = !! this.sender;
				
				if ( !! this.sender )
				{
					this.audio.play().catch ( ( err ) =>
					{
						this._callbacks.onsystem ( 
							`'${this.name||'void'}' wants to talk. Enable yours mic too.`
						);
					});
				}

				this._callbacks.ondata ({ uuid: this.id, kind: 'mic', voice: true });
			}
			
			async addTrack ( micro )
			{
				const track = micro.getAudioTracks()[0];
				
				if ( ! this.audio )
				{
					this.audio = new Audio();
					this.audio.play().catch ( () => {} );
				}
				
				if ( this.sender )
				{
					this.restoreAudio ();
					return this.sender.replaceTrack ( track );
				}
				
				if ( this.pc.signalingState !== 'stable' )
				{
					await this.waitsignaling ();
				}
				
				if ( this.pc.signalingState === 'closed' )
				{
					return this.restoreAudio ();
				}
				
				this.sender = this.pc.addTrack ( track, micro );
				
				this.restoreAudio ();

				this.reneg ();
				
				this.send ( null, { type: 'voice', enabled: true });
			}
			
			async removeTrack ()
			{
				if ( ! this.sender ) return this.cleanAudio ( true );
				
				if ( this.pc.signalingState !== 'stable' )
				{
					await this.waitsignaling ();
				}
				
				if ( this.pc.signalingState === 'closed' || ! this.sender )
				{
					return this.cleanAudio ( true );
				}
				
				this.pc.removeTrack ( this.sender );
				this.sender = null;

				this.cleanAudio ( true );
				
				this.reneg ();
				
				this.send ( null, { type: 'voice', enabled: false });
			}

			async waitsignaling ()
			{
				return new Promise( ( resolve ) =>
				{
					const hnd = () =>
					{
						if ( 
							this.pc.signalingState === 'stable'
							||
							this.pc.signalingState === 'closed'
						) {
							this.pc.removeEventListener ( 'signalingstatechange', hnd );
							resolve ();
						}
					};
					this.pc.addEventListener ( 'signalingstatechange', hnd );
					hnd ();
				});
			}
			
			async reneg ()
			{
				if  ( this.pc.signalingState !== 'stable' )
				{					
					if ( this.iamteapot() )
					{
						console.log('rollback off, wait answer');
						return; // wait answer
					}
					console.log('rollback on, running...');
					await this.pc.setLocalDescription ({ type: 'rollback' });
				}
				
				this.send (
					null, { type: 'offer', offer: await this.createOffer() }
				);
			}
			
			restoreAudio ()
			{
				if ( ! this.audio ) return;

				if ( this.audio.paused )
				{
					this.audio.play().catch ( () => {} );
				}

				if ( this.audio.srcObject )
				{
					const track = this.audio.srcObject.getAudioTracks()[0];

					track.enabled = true;
				}
			}
			
			cleanAudio ( soft )
			{
				if ( ! this.audio ) return;

				this.audio.pause();
				
				if ( soft )
				{
					if ( this.audio.srcObject )
					{
						const track = this.audio.srcObject.getAudioTracks()[0];
						track.enabled = false;
					}
				}
				else
				{
					if ( this.audio.srcObject )
					{
						this.audio.srcObject.getTracks().forEach( ( t ) => t.stop() );
						this.audio.srcObject = null;
					}

					this.audio.removeAttribute('src');
					this.audio = null;
				}
			}
		
			state ()
			{
				if ( typeof this.pc.connectionState !== 'undefined' )
				{
					return this.pc.connectionState;
				}

				const cn = this.pc.iceConnectionState;
				
				if ( cn === 'checking' ) return 'connecting';
				if ( cn === 'completed' ) return 'connected';
				return cn;
			}
			
			onstate ( e )
			{
				clearTimeout ( this.tm[0] || -1 );
				
				const cn = this.state ();				

				switch ( cn )
				{
					case 'connected':
							clearTimeout ( this.tm[2] || -1 );
						break;
					case 'disconnected':
							this.tm[0] = setTimeout ( () => this.reice (), 5000 );
						break;
					case 'failed':
							this.tm[0] = setTimeout ( () => this.reice (), 5000 );
						break;
					case 'closed':
							clearTimeout ( this.tm[2] || -1 );
						break;
				}
			}
			
			iamteapot ()
			{
				const meInt = parseInt ( this.me.replace ( '-', '' ), 16 ) || 0;
				const idInt = parseInt ( this.id.replace ( '-', '' ), 16 ) || 1;
				
				return ( meInt >= idInt );
			}
			
			async reice ()
			{
				if ( this.aborted() || this.iamteapot() )
				{
					return this._callbacks.signal ({ close : [ this.id ] });
				}
				
				this._callbacks.signal ({ retry : [ this.id ] });
			}
			
			async createOffer ( restart )
			{
				try
				{
					//this._callbacks.onsystem ( `Sending new offer to '${this.name||'void'}'...` );
					const offer = restart
						? await this.pc.createOffer({ iceRestart: true })
						: await this.pc.createOffer();
						
					await this.pc.setLocalDescription ( offer );
					
					this.checkStateAfter ( 'create' );

					const goffer = await this.waitgathering ( 'stable' );
					return (
							this.pc
							&&
							this.pc.signalingState === 'have-local-offer'
						) ? goffer : null;
				}
				catch ( e )
				{
					console.log ( e );
				}
			}

			async acceptAnswer ( answer )
			{
				if ( answer.type !== 'answer' ) return null;
				
				await this.pc.setRemoteDescription ( answer );
				
				this.checkStateAfter ( 'answer' );
			}
			
			async acceptOffer ( offer )
			{
				if ( offer.type !== 'offer' ) return null;

				try
				{
					//this._callbacks.onsystem ( `Connecting to '${this.name||'void'}'...` );
					await this.pc.setRemoteDescription ( offer );

					const answer = await this.pc.createAnswer ();
					await this.pc.setLocalDescription ( answer );

					this.checkStateAfter ( 'offer' );

					return await this.waitgathering ();
				}
				catch ( e )
				{
					console.log ( e );
				}
			}

			checkStateAfter ( type )
			{
				clearTimeout ( this.tm[2] || -1 );

				this.tm[2] = setTimeout ( () =>
				{
					if ( this.state () === 'connected' ) return;
					
					this.reice ();

				}, 30000 );
			}

			waitgathering ( signalingState )
			{
				return new Promise ( ( resolve ) =>
				{
					if ( this.pc.iceGatheringState === 'complete' )
					{
						resolve ( this.pc.localDescription );
						return;
					}

					const change = () =>
					{
						if (
							this.pc.iceGatheringState === 'complete'
							||
							this.pc.signalingState === 'closed'
							||
							(
								!! signalingState
								&& 
								this.pc.signalingState === signalingState
							)
						) {
							end ();
						}
					};
					
					const end = () =>
					{
						this.ac.signal.removeEventListener ( 'abort',
							end
						);

						clearTimeout ( this.tm[1] || -1 );

						if ( this.pc )
						{
							this.pc.removeEventListener ( 'icegatheringstatechange',
								change
							);
							this.pc.removeEventListener ( 'signalingstatechange',
								change
							);
						}

						resolve ( this.pc && this.pc.localDescription );
					};
					
					this.tm[1] = setTimeout ( end, 3000 );
					
					this.pc.addEventListener ( 'icegatheringstatechange',
						change, { signal: this.ac.signal }
					);
					this.pc.addEventListener ( 'signalingstatechange',
						change, { signal: this.ac.signal }
					);
					this.ac.signal.addEventListener ( 'abort',
						end, { once: true }
					);
				});
			}
			
			async onmessage ( e )
			{
				const data = e.data;

				if ( typeof data === 'string' )
				{
					const message = JSON.parse ( data );

					switch ( message.type )
					{
						case 'message':
							this._callbacks.onchat ( this.id, message );
							break;
						case 'offer':
							if ( ! message.offer ) return;
							this.send (
								e.target,
								{
									type: 'answer',
									answer: await this.acceptOffer ( message.offer )
								}
							);
							break;
						case 'answer':
							if ( ! message.answer ) return;
							await this.acceptAnswer ( message.answer );
							break;
						case 'voice':
							this._callbacks.ondata (
							{
								uuid: this.id,
								kind: 'mic',
								voice: message.enabled
							});
							break;
						case 'close':
							this._callbacks.signal ({ close : [ this.id ] });
							break;
					}
					return;
				}
			}
			
			send ( dc, message, fn, args)
			{
				dc = dc || this.dcs[0];
				if ( ! dc )
				{
					return fn && fn ( this.id, args, new Stderr ( `No data channel`, 1 ) );
				}
				
				// todo: send header (type, chunksize) + data //const chunks = [...message];
				let data;
				if ( typeof message === 'object' )
				{
					data = JSON.stringify ( message );
				}
				
				dc._app.queue.push ( data );
				const ind = dc._app.queue.length - 1;
				
				if ( fn )
				{
					dc._app.fns.set ( ind, [ fn, args || null ] );
				}
				
				if ( ! dc._app.busy )
				{
					dc._app.busy = 1;
					this._send ( this, dc );
				}
			}
			
			_send ( me, dc )
			{
				if ( me.aborted () || dc.readyState === 'closed' || dc._app.busy > 16 )
				{
					for ( const [ _, fns ] of dc._app.fns.entries() )
					{
						fns[0] ( me.id, fns[1], new Stderr ( `Send`, 1 ) );
					}
					dc._app.busy = 0;
					return dc._app.fns.clear();
				}

				while ( dc._app.head < dc._app.queue.length )
				{
					if ( dc.readyState !== 'open' )
					{
						dc._app.busy++;
						return setTimeout ( me._send, 500, me, dc );
					}

					if ( dc.bufferedAmount > dc.bufferedAmountLowThreshold )
					{
						dc.onbufferedamountlow = () => 
						{
							dc.onbufferedamountlow = null;
							me._send ( me, dc );
						};
						return;
					}
					
					dc.send ( dc._app.queue [ dc._app.head ] );
					dc._app.queue [ dc._app.head ] = null;
					
					if ( dc._app.fns.has ( dc._app.head ) )
					{
						const [ fn, args ] = dc._app.fns.get ( dc._app.head );
						dc._app.fns.delete ( dc._app.head );

						fn ( me.id, args );
					}
					
					dc._app.head++;
				}
				
				dc._app.queue.length = 0;
				dc._app.head = 0;
				dc._app.busy = 0;
			}
		})();
	}
});