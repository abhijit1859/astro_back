import { Controller, Post, Body, Headers, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';

@ApiTags('Webhooks')
@Controller('webhook')
export class WebhookController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('pay')
  @ApiOperation({ summary: 'Razorpay webhook/pay handler' })
  async handleWebhook(
    @Body() body: any,
    @Headers('x-razorpay-signature') signature: string,
    @Req() req: any,
  ) {
    return this.paymentsService.handleWebhook(body, signature, req.rawBody);
  }
}
