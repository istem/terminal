
/** 
 * Runner commands for Terminal
 * 
 * @author me 2026
 */

Registry.put ( class Runner
{
	static id = 'Runner';

	static _pid = 1;
	
	queue = {};

	constructor () { }
	
	getPid ()
	{
		return Runner._pid++;
	}
	
	prepare ( wrapper, command, terminal, resolve, reject, buff, output, signal )
	{
		const pid = this.getPid();
		
		// обработка wraper здесь
		// объединяем сигнал signal с wrapper, если нужно ... или блять что как вообще блять блять блять...
		
		
		//wrapper (command) => wrap all (terminal resolve reject buff flush signal)
		
		this.queue[ pid ] =
		{
			promise  : null,
			psignal  : signal || null,
			command  : command.command,
			cmd      : command,
			tty	     : { terminal, buff, output, resolve, reject },
			resolve  : ( m ) => ( resolve ( m ),this.off ( pid ) ), // > output.txt? | wrapper.finish?
			reject   : ( m ) => ( reject  ( m ),this.off ( pid ) )
		};
		
		return pid;
	}
	
	exec ( pid )
	{
		if ( ! this.queue[ pid ] )
		{
			throw new Stderr ( `Process '${pid}' not found...`, 1 );
		}
		
		this.queue[ pid ].promise = this.run ( pid );
	}
	
	
	on ( pid )
	{
		const name = this.queue[ pid ].command;
		
		if ( !! this.queue[ pid ].instance )
		{
			throw new Stderr ( `command '${name}' : already running...`, 3 );
		}
		
		const Ref = Registry.get.command ( name );

		if ( ! Ref )
		{
			throw new Stderr ( `command '${name}' : not installed`, 1 );
		}
		
		this.queue[ pid ].ac = new AbortController();
		this.queue[ pid ].asignal = this.queue[ pid ].ac.signal;
		
		if ( this.queue[ pid ].psignal )
		{
			if ( this.queue[ pid ].psignal.aborted )
			{
				return this.off ( pid );
			}
			
			this.queue[ pid ].psignal.addEventListener (
				'abort',
				( e ) => this.off ( pid, e ), // this.queue[ pid ].psignal.reason
				{
					once   : true
					/*signal : this.queue[ pid ].asignal*/
				}
			);
		}

		this.queue[ pid ].signal = this.queue[ pid ].asignal;

		this.queue[ pid ].instance = new Ref (
				this.queue[ pid ].signal,
				this.queue[ pid ].tty.terminal
			);
	}
	
	off ( pid )
	{
		if ( ! ( pid in this.queue ) )
		{
			return;
		}
		
		if (
			!! this.queue[ pid ].asignal
			&&
			! this.queue[ pid ].asignal.aborted
		) {
			this.queue[ pid ].ac.abort();
		}

		if ( !! this.queue[ pid ] && !! this.queue[ pid ].instance )
		{
			this.queue[ pid ].instance.destructor();
		}

		delete this.queue[ pid ];
	}
	
	async run ( pid )
	{
		try
		{
			this.on ( pid );
			
			if ( this.queue[ pid ] )
			{
				this.queue[ pid ].instance.run (
					this.queue[ pid ].cmd,
					this.queue[ pid ].tty.buff,
					this.queue[ pid ].resolve,
					this.queue[ pid ].reject,
					this.queue[ pid ].tty.output
				);
			}
		}
		catch ( e )
		{
			this.queue[ pid ].tty.reject ( e );
			this.off ( pid );
		}
	}
		
	kill ( pid, sigterm )
	{
		if ( ! this.queue[ pid ] )
		{
			return;
		}

		switch ( sigterm )
		{
			case 2: // SIGINT : Ctrl+C
					// = "Ctrl^C interrupted...", success false
					this.off (pid);
				break;
			case 9: // SIGKILL : ?
					// = undefined, success false
					this.off (pid);
				break;
			case 15: // SIGTERM : Esc
					if ( !! this.queue[ pid ].instance )
					{
						this.queue[ pid ].instance.escape ( sigterm );
					}
					else
					{
						this.off ( pid );
					}
				break;
			default:
		}
	}
});
