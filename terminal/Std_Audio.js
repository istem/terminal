
/**
 * Std_Audio for StdIO Terminal Shell
 * 
 * @author me 2026
 */

Registry.put ( class Std_Audio
{
	static id = 'Std_Audio';

	_audio  = false;
	_oscill = null;
	_gain   = null;
	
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
	}
	
	destructor ()
	{
		this.stop();
		
		this._audio  = 
		this._oscill = 
		this._gain   = null;
	}

	stop ()
	{
		const oldOsc = this._oscill;
		const oldGan = this._gain;

		this._oscill = null;
		this._gain   = null;

		if ( oldOsc )
		{
			try
			{
				//oldGan.gain.setTargetAtTime ( 0, this._audio.currentTime, .015 );
				//oldOsc.stop ( this._audio.currentTime + .05 );
				oldOsc.stop();
				oldOsc.disconnect();
			}
			catch (e) {}
		}
	};

	beep ( duration, pitch, ramp, toPitch )
	{
		this.stop();

		if ( this._audio === null )
		{
			return;
		}

		if ( ! this._audio )
		{
			this._audio = new ( window.AudioContext || window.webkitAudioContext )()
		}

		pitch = Math.max ( -10, Math.min ( 10, pitch||0 ) );
		const freq = 440 + pitch * 30;

		const oscill = this._audio.createOscillator();
		const gain  = this._audio.createGain();

		oscill.type = 'square'; // sine, square, sawtooth, triangle
		oscill.frequency.setValueAtTime ( freq, this._audio.currentTime );

		if ( !! toPitch )
		{
			toPitch = Math.max ( -10, Math.min ( 200, toPitch||0 ) );
			const toFreq = 440 + toPitch * 30;

			oscill.frequency.exponentialRampToValueAtTime (
					toFreq,
					this._audio.currentTime + duration
				);
		}

		gain.gain.setValueAtTime ( .1, this._audio.currentTime );

		if ( !! ramp )
		{
			gain.gain.exponentialRampToValueAtTime (
					.0001,
					this._audio.currentTime + duration
				);
		}

		oscill.connect ( gain );
		gain.connect ( this._audio.destination );

		oscill.onended = () =>
		{
			if ( this._oscill === oscill )
			{
				this._oscill = null;
				this._gain   = null;
			}
		};

		oscill.start ();
		oscill.stop ( this._audio.currentTime + duration );

		this._oscill = oscill;
		this._gain   = gain;
	}
});
